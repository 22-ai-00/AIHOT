import { timingSafeEqual } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { credential } from "@aihot/backend/config";
import type { ServerModule } from "@aihot/backend/modules";
import {
  ZpdValidationError,
  deleteZpdArticle,
  getZpdArticle,
  listZpdArticles,
  upsertZpdArticle,
} from "./backend/store.ts";

const PLACEHOLDER = /^(|changeme|change-me|placeholder|xxx+|todo|test|dev|your[-_]?token.*)$/i;

function authorized(req: FastifyRequest): boolean {
  const expected = credential("auth", "INGEST_TOKEN") ?? "";
  if (PLACEHOLDER.test(expected) || expected.length < 16) return false;
  const given = /^Bearer\s+(.+)$/i.exec(req.headers.authorization ?? "")?.[1]?.trim() ?? "";
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function unauthorized(reply: FastifyReply) {
  return reply.code(401).header("Cache-Control", "no-store").type("text/plain; charset=utf-8").send("Unauthorized");
}

function registerZpdRoutes(app: FastifyInstance): void {
  app.get("/api/zpd", async (req, reply) => {
    const query = (req.query ?? {}) as { limit?: string; domain?: string };
    const parsedLimit = query.limit ? Number(query.limit) : 50;
    const limit = Number.isFinite(parsedLimit) ? parsedLimit : 50;
    const data = await listZpdArticles({ limit, domain: query.domain ?? null });
    reply.header("Cache-Control", "public, max-age=30, stale-while-revalidate=60");
    return data;
  });

  app.get<{ Params: { slug: string } }>("/api/zpd/:slug", async (req, reply) => {
    const article = await getZpdArticle(req.params.slug);
    if (!article) {
      return reply.code(404).header("Cache-Control", "no-store").send({ error: "not found" });
    }
    reply.header("Cache-Control", "public, max-age=60, stale-while-revalidate=120");
    return article;
  });

  app.post("/api/zpd/ingest", async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    if (!authorized(req)) return unauthorized(reply);
    try {
      const result = await upsertZpdArticle(req.body);
      return reply.code(result.created ? 201 : 200).send({ ok: true, ...result });
    } catch (error) {
      if (error instanceof ZpdValidationError) {
        return reply.code(error.status).send({ ok: false, error: error.message });
      }
      req.log.error({ err: error }, "zpd ingest failed");
      return reply.code(500).send({ ok: false, error: "internal error" });
    }
  });

  app.delete<{ Params: { slug: string } }>("/api/zpd/:slug", async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    if (!authorized(req)) return unauthorized(reply);
    const deleted = await deleteZpdArticle(req.params.slug);
    if (!deleted) return reply.code(404).send({ ok: false, error: "not found" });
    return { ok: true, slug: req.params.slug };
  });
}

async function renderZpdLatestMarkdown(limit = 10): Promise<string> {
  const { items, total } = await listZpdArticles({ limit });
  if (items.length === 0) return "# 认知拓展（ZPD）\n\n暂无已归档篇目。\n";
  const lines = [`# 认知拓展（ZPD）最近 ${items.length} 篇（共 ${total} 篇）`, ""];
  for (const item of items) {
    lines.push(`- [${item.publishedDate}] [${item.domain}] **${item.title}**（/zpd/${item.slug}）`);
    lines.push(`  - ${item.summary}`);
  }
  return lines.join("\n") + "\n";
}

export const zpdServerModule: ServerModule = {
  name: "zpd",
  tables: { zpd_articles: "core" },
  http: registerZpdRoutes,
  agent: {
    abilities: [
      {
        path: "/zpd",
        title: "认知拓展（ZPD）",
        ask: "最近有哪些面向认知盲区的深度拓展篇目",
        answer: () => renderZpdLatestMarkdown(10),
        etagPrefix: "zpd-latest",
        cacheControl: "public, max-age=60, stale-while-revalidate=120",
        mcp: {
          tool: "get_zpd_latest",
          use: "for recent Zone-of-Proximal-Development cognitive expansion articles",
          description: "List recent ZPD cognitive expansion articles archived on this site.",
          input: z.object({
            limit: z.number().int().min(1).max(30).optional().describe("Max articles to return (default 10)"),
          }),
          run: async (args) => {
            const limit = typeof args.limit === "number" ? args.limit : 10;
            const data = await listZpdArticles({ limit });
            const text = await renderZpdLatestMarkdown(limit);
            return { text, structured: { total: data.total, items: data.items } };
          },
        },
      },
    ],
  },
  llms: () => ({
    pages: ["- `/zpd`：最近发展区（ZPD）认知拓展与原理检验归档"],
    api: ["- `GET /api/zpd` 与 `GET /api/zpd/:slug`：读取认知拓展文章列表与正文（含参考来源与检验题）"],
  }),
};
