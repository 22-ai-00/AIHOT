import { useState } from "react";
import { useLoaderData } from "react-router";
import { SITE } from "@aihot/site";
import { cachedPage, loadOr404, pagePathname } from "@aihot/web/lib/api.server";
import { pageReuse } from "@aihot/web/lib/page-reuse";
import { breadcrumbLd, pageMeta } from "@aihot/web/lib/seo";
import { ArticleLayout, RailSection } from "@aihot/web/components/ui/Page";
import { Kicker } from "@aihot/web/components/ui/Kicker";
import { Badge } from "@aihot/web/components/ui/Badge";
import { IntentLink } from "@aihot/web/components/ui/IntentLink";
import { PhoneBar } from "@aihot/web/components/shell/PhoneBar";
import { IconArrowLeft } from "@aihot/web/components/icons";
import type { Screen } from "@aihot/web/components/shell/screens";
import { L, localeOf, translator, useT, type Text } from "@aihot/web/lib/i18n";
import type { ZpdArticleDetail, ZpdDifficulty } from "../types.ts";
import { ZpdMarkdown } from "./markdown.tsx";

export const handle: Screen = { name: L("认知拓展", "ZPD") };
export { pageHeaders as headers } from "@aihot/web/lib/api.server";
export const { clientLoader, shouldRevalidate } = pageReuse<typeof loader>();

const DIFFICULTY_LABEL: Record<ZpdDifficulty, { text: Text; tone: "ok" | "accent" | "amber" }> = {
  intro: { text: L("入门引导", "Intro"), tone: "ok" },
  medium: { text: L("最近发展区", "ZPD Core"), tone: "accent" },
  deep: { text: L("深度拆解", "Deep Dive"), tone: "amber" },
};

export async function loader({ params, request }: { params: { slug?: string }; request: Request }) {
  const _path = pagePathname(request);
  void _path;
  const slug = encodeURIComponent(params.slug ?? "");
  const article = await loadOr404<ZpdArticleDetail>(`/api/zpd/${slug}`, { signal: request.signal });
  return cachedPage(60, article);
}

export function meta({ loaderData, location }: { loaderData?: ZpdArticleDetail; location: { pathname: string } }) {
  const locale = localeOf(location.pathname);
  const t = translator(locale);
  const title = loaderData
    ? `${loaderData.title} · ${t("认知拓展", "ZPD")}`
    : t("认知拓展", "ZPD");
  return pageMeta({
    locale,
    title,
    description: loaderData?.summary ?? t(`${SITE.name} 认知拓展文章`, `ZPD insight on ${SITE.name}`),
    path: loaderData ? `/zpd/${loaderData.slug}` : "/zpd",
    image: "/og/pages/daily.png",
    jsonLd: [
      breadcrumbLd([
        { name: SITE.name, path: "/" },
        { name: t("认知拓展", "ZPD"), path: "/zpd" },
        ...(loaderData ? [{ name: loaderData.title, path: `/zpd/${loaderData.slug}` }] : []),
      ], locale),
    ],
  });
}

export default function ZpdDetailPage() {
  const article = useLoaderData<typeof loader>();
  const t = useT();
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const [notes, setNotes] = useState<Record<number, string>>({});
  const diff = DIFFICULTY_LABEL[article.difficulty];

  const toggleAnswer = (idx: number) => {
    setRevealed((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const leftRail = (
    <RailSection title={t("篇目信息", "Article Info")}>
      <dl className="space-y-2.5 text-ui-caption">
        <div>
          <dt className="text-ink-4">{t("发布日期", "Published")}</dt>
          <dd className="mt-0.5 font-mono text-ink">{article.publishedDate}</dd>
        </div>
        <div>
          <dt className="text-ink-4">{t("所属领域", "Domain")}</dt>
          <dd className="mt-0.5 text-ink">{article.domain}</dd>
        </div>
        <div>
          <dt className="text-ink-4">{t("难度校准", "Level")}</dt>
          <dd className="mt-0.5"><Badge tone={diff.tone}>{t(diff.text)}</Badge></dd>
        </div>
        {article.triggerContext && (
          <div>
            <dt className="text-ink-4">{t("触发线索", "Trigger")}</dt>
            <dd className="mt-0.5 leading-relaxed text-ink-2">{article.triggerContext}</dd>
          </div>
        )}
      </dl>
    </RailSection>
  );

  const rightRail = (
    <RailSection title={t(`参考来源 (${article.sources.length})`, `Sources (${article.sources.length})`)}>
      <ol className="space-y-3 text-ui-caption">
        {article.sources.map((src, idx) => (
          <li key={idx} className="leading-relaxed">
            <a
              href={src.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-accent transition-colors hover:text-accent-ink"
            >
              {idx + 1}. {src.title}
            </a>
            {src.note && <p className="mt-0.5 text-ink-4">{src.note}</p>}
          </li>
        ))}
      </ol>
    </RailSection>
  );

  return (
    <>
      <PhoneBar title={t("认知拓展", "ZPD")} back={{ to: "/zpd", label: L("认知拓展", "ZPD") }} />
      <div className="pb-16 pt-4 lg:pt-0">
        <ArticleLayout left={leftRail} right={rightRail}>
          <div className="mb-5 hidden lg:block">
            <IntentLink
              viewTransition
              to="/zpd"
              className="inline-flex items-center gap-1.5 text-ui-label text-ink-3 transition-colors hover:text-accent"
            >
              <IconArrowLeft size={15} />
              {t("返回认知拓展归档", "Back to ZPD Archive")}
            </IntentLink>
          </div>

          <header className="border-b border-line pb-5">
            <Kicker>
              {t("最近发展区", "ZPD")} · {article.domain}
            </Kicker>
            <h1 className="mt-2.5 text-ui-title-5 font-semibold leading-tight tracking-tight text-ink">
              {article.title}
            </h1>
            {article.subtitle && (
              <p className="mt-2 text-ui-body text-ink-3">{article.subtitle}</p>
            )}
            <div className="mt-3.5 flex flex-wrap items-center gap-2 text-ui-caption text-ink-4">
              <time className="font-mono">{article.publishedDate}</time>
              <Badge tone={diff.tone}>{t(diff.text)}</Badge>
              {article.triggerContext && (
                <span>
                  · {t("线索：", "Trigger: ")}
                  {article.triggerContext}
                </span>
              )}
            </div>
            <p className="mt-4 rounded-tile border border-line-soft bg-bg-sunk px-4 py-3 text-ui-body-sm leading-relaxed text-ink-2">
              {article.summary}
            </p>
          </header>

          <div className="mt-6">
            <ZpdMarkdown source={article.bodyMarkdown} />
          </div>

          {article.demoMarkup && (
            <section className="mt-8 overflow-hidden rounded-card border border-line bg-surface">
              <div className="flex items-center justify-between border-b border-line-soft px-4 py-2.5">
                <span className="text-ui-label font-semibold text-ink">{t("交互式原理演示", "Interactive Demo")}</span>
                <span className="text-ui-caption text-ink-4">{t("沙箱本地运行", "Sandboxed locally")}</span>
              </div>
              <iframe
                title={`${article.title} ${t("交互演示", "interactive demo")}`}
                sandbox="allow-scripts"
                srcDoc={article.demoMarkup}
                className="h-[420px] w-full border-0 bg-white"
              />
            </section>
          )}

          {article.questions.length > 0 && (
            <section className="mt-10 rounded-card border border-line bg-surface p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-ui-heading-sm font-semibold text-ink">
                  {t(`核心原理检验（${article.questions.length} 题）`, `Core Principle Checks (${article.questions.length})`)}
                </h2>
                <span className="text-ui-caption text-ink-4">{t("先写判断再看解析", "Try before revealing")}</span>
              </div>
              <div className="mt-4 space-y-5">
                {article.questions.map((q, idx) => {
                  const open = Boolean(revealed[idx]);
                  return (
                    <div key={idx} className="border-t border-line-soft pt-4 first:border-t-0 first:pt-0">
                      <p className="text-ui-body-sm font-medium leading-relaxed text-ink">
                        Q{idx + 1}. {q.prompt}
                      </p>
                      {q.hint && (
                        <p className="mt-1 text-ui-caption text-ink-4">
                          {t("提示：", "Hint: ")}
                          {q.hint}
                        </p>
                      )}
                      <textarea
                        rows={2}
                        value={notes[idx] ?? ""}
                        onChange={(e) => setNotes((prev) => ({ ...prev, [idx]: e.target.value }))}
                        placeholder={t(
                          "写下你的判断（仅留在当前页面用于自测，或在飞书里直接回给 Ray 校准深度）...",
                          "Write your answer here (stays local, or reply to Ray in Feishu to calibrate difficulty)...",
                        )}
                        className="mt-2.5 w-full rounded-control border border-line bg-bg px-3 py-2 text-ui-label text-ink placeholder:text-ink-4 focus:border-accent focus:outline-none"
                      />
                      <div className="mt-2">
                        <button
                          type="button"
                          onClick={() => toggleAnswer(idx)}
                          className="rounded-control border border-line bg-bg-sunk px-3 py-1 text-ui-caption font-medium text-ink-2 transition-colors hover:border-accent hover:text-accent"
                        >
                          {open ? t("收起参考解析", "Hide explanation") : t("查看参考解析", "Reveal explanation")}
                        </button>
                      </div>
                      {open && (
                        <div className="mt-2.5 rounded-control border border-accent/25 bg-accent-softer px-3.5 py-2.5 text-ui-label leading-relaxed text-ink-2">
                          <span className="font-semibold text-accent">{t("参考解析：", "Explanation: ")}</span>
                          {q.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section className="mt-8 border-t border-line pt-5 side:hidden">
            <h2 className="text-ui-label font-semibold text-ink">
              {t(`参考来源（${article.sources.length}）`, `Sources (${article.sources.length})`)}
            </h2>
            <ol className="mt-2.5 space-y-2 text-ui-label">
              {article.sources.map((src, idx) => (
                <li key={idx}>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-accent underline decoration-line-strong underline-offset-2"
                  >
                    {idx + 1}. {src.title}
                  </a>
                  {src.note && <span className="ml-1.5 text-ink-4">— {src.note}</span>}
                </li>
              ))}
            </ol>
          </section>
        </ArticleLayout>
      </div>
    </>
  );
}
