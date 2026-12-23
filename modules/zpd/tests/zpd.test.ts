import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import Fastify from "fastify";
import { closeDb, sql } from "@aihot/backend/db";
import { deleteZpdArticle, getZpdArticle, listZpdArticles, upsertZpdArticle, ZpdValidationError } from "../backend/store.ts";
import { zpdServerModule } from "../server.ts";

const TEST_TOKEN = "zpd-test-ingest-token-0123456789abcdef";

const SAMPLE = {
  slug: "2026-12-22-causal-vs-correlation-eval",
  publishedDate: "2026-12-22",
  title: "为什么离线评测高分不等于线上体验变好：Goodhart 定律与因果反事实",
  subtitle: "从评测指标失真看 Agent 四层归因",
  summary: "拆解离线评测集与线上真实分布漂移之间的结构性鸿沟，以及如何用最小反事实干预定位真根因。",
  domain: "评测与因果推断",
  difficulty: "medium" as const,
  triggerContext: "桌面 OS Agent 质量归因与模型评测实践",
  bodyMarkdown: "## 1. 核心反直觉\n\n当一个代理指标成为优化目标时，它就不再是好指标。\n\n- 代理指标可被过拟合\n- 线上分布持续漂移\n",
  sources: [
    {
      title: "Goodhart's Law and Metric Gaming in ML Evaluation",
      url: "https://arxiv.org/abs/2201.03544",
      note: "讨论代理指标在强化与评测优化下的失效模式",
    },
  ],
  questions: [
    {
      prompt: "如果某个离线评测集得分涨了 8%，但线上同类场景工单量没降，哪两类机制最值得优先排查？",
      answer: "优先排查（1）评测集分布与线上真实环境/输入分布不一致；（2）优化只命中了评测器的表面特征（Goodhart 效应），而非真实失败根因层。",
    },
  ],
};

before(async () => {
  await sql`DELETE FROM zpd_articles`;
});

after(async () => {
  await sql`DELETE FROM zpd_articles`;
  await closeDb();
});

test("zpd store validates payloads and rejects malformed input", async () => {
  await assert.rejects(() => upsertZpdArticle({ ...SAMPLE, slug: "Bad Slug!" }), ZpdValidationError);
  await assert.rejects(() => upsertZpdArticle({ ...SAMPLE, publishedDate: "2026/12/22" }), ZpdValidationError);
  await assert.rejects(() => upsertZpdArticle({ ...SAMPLE, sources: [] }), ZpdValidationError);
  await assert.rejects(
    () => upsertZpdArticle({ ...SAMPLE, sources: [{ title: "bad", url: "javascript:alert(1)" }] }),
    ZpdValidationError,
  );
});

test("zpd store upserts idempotently, filters by domain, and deletes", async () => {
  const first = await upsertZpdArticle(SAMPLE);
  assert.equal(first.created, true);
  assert.equal(first.article.slug, SAMPLE.slug);
  assert.equal(first.article.sourceCount, 1);
  assert.equal(first.article.questionCount, 1);

  const updated = await upsertZpdArticle({ ...SAMPLE, title: "更新后的标题", difficulty: "deep" });
  assert.equal(updated.created, false);
  assert.equal(updated.article.title, "更新后的标题");
  assert.equal(updated.article.difficulty, "deep");

  const loaded = await getZpdArticle(SAMPLE.slug);
  assert.ok(loaded);
  assert.equal(loaded.title, "更新后的标题");

  const list = await listZpdArticles({ domain: SAMPLE.domain });
  assert.equal(list.total, 1);
  assert.deepEqual(list.domains, [SAMPLE.domain]);

  const empty = await listZpdArticles({ domain: "不存在的领域" });
  assert.equal(empty.total, 0);

  assert.equal(await deleteZpdArticle(SAMPLE.slug), true);
  assert.equal(await getZpdArticle(SAMPLE.slug), null);
});

test("zpd http routes enforce INGEST_TOKEN on writes and serve public reads", async () => {
  const prevToken = process.env.INGEST_TOKEN;
  process.env.INGEST_TOKEN = TEST_TOKEN;
  const app = Fastify();
  zpdServerModule.http?.(app);
  await app.ready();

  try {
    const unauth = await app.inject({ method: "POST", url: "/api/zpd/ingest", payload: SAMPLE });
    assert.equal(unauth.statusCode, 401);

    const created = await app.inject({
      method: "POST",
      url: "/api/zpd/ingest",
      headers: { authorization: `Bearer ${TEST_TOKEN}` },
      payload: SAMPLE,
    });
    assert.equal(created.statusCode, 201);
    const createdBody = created.json() as { ok: boolean; created: boolean };
    assert.equal(createdBody.ok, true);
    assert.equal(createdBody.created, true);

    const listRes = await app.inject({ method: "GET", url: "/api/zpd" });
    assert.equal(listRes.statusCode, 200);
    const listBody = listRes.json() as { total: number; items: Array<{ slug: string }> };
    assert.equal(listBody.total, 1);
    assert.equal(listBody.items[0]?.slug, SAMPLE.slug);

    const detailRes = await app.inject({ method: "GET", url: `/api/zpd/${SAMPLE.slug}` });
    assert.equal(detailRes.statusCode, 200);
    assert.equal((detailRes.json() as { title: string }).title, SAMPLE.title);

    const delUnauth = await app.inject({ method: "DELETE", url: `/api/zpd/${SAMPLE.slug}` });
    assert.equal(delUnauth.statusCode, 401);

    const delOk = await app.inject({
      method: "DELETE",
      url: `/api/zpd/${SAMPLE.slug}`,
      headers: { authorization: `Bearer ${TEST_TOKEN}` },
    });
    assert.equal(delOk.statusCode, 200);

    const missing = await app.inject({ method: "GET", url: `/api/zpd/${SAMPLE.slug}` });
    assert.equal(missing.statusCode, 404);
  } finally {
    await app.close();
    if (prevToken === undefined) delete process.env.INGEST_TOKEN;
    else process.env.INGEST_TOKEN = prevToken;
  }
});
