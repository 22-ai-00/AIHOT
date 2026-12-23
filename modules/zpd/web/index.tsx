import { useState } from "react";
import { useLoaderData } from "react-router";
import { SITE } from "@aihot/site";
import { cachedPage, loadOr404, pagePathname } from "@aihot/web/lib/api.server";
import { pageReuse } from "@aihot/web/lib/page-reuse";
import { breadcrumbLd, pageMeta } from "@aihot/web/lib/seo";
import { AsideCard, EmptyState, ReadingLayout } from "@aihot/web/components/ui/Page";
import { Kicker } from "@aihot/web/components/ui/Kicker";
import { Badge } from "@aihot/web/components/ui/Badge";
import { IntentLink } from "@aihot/web/components/ui/IntentLink";
import { PhoneBar } from "@aihot/web/components/shell/PhoneBar";
import type { Screen } from "@aihot/web/components/shell/screens";
import { L, localeOf, translator, useT, type Text } from "@aihot/web/lib/i18n";
import type { ZpdDifficulty, ZpdListResponse } from "../types.ts";

export const handle: Screen = { name: L("认知拓展", "ZPD") };
export { pageHeaders as headers } from "@aihot/web/lib/api.server";
export const { clientLoader, shouldRevalidate } = pageReuse<typeof loader>();

const DIFFICULTY_LABEL: Record<ZpdDifficulty, { text: Text; tone: "ok" | "accent" | "amber" }> = {
  intro: { text: L("入门引导", "Intro"), tone: "ok" },
  medium: { text: L("最近发展区", "ZPD Core"), tone: "accent" },
  deep: { text: L("深度拆解", "Deep Dive"), tone: "amber" },
};

export async function loader({ request }: { request: Request }) {
  const _path = pagePathname(request);
  void _path;
  const list = await loadOr404<ZpdListResponse>("/api/zpd?limit=100", { signal: request.signal });
  return cachedPage(30, list);
}

export function meta({ location }: { location: { pathname: string } }) {
  const locale = localeOf(location.pathname);
  const t = translator(locale);
  return pageMeta({
    locale,
    title: t("认知拓展 · 最近发展区（ZPD）归档", "ZPD · Cognitive Expansion Archive"),
    description: t(
      `${SITE.name} 的个人最近发展区（ZPD）认知拓展与核心原理检验归档。`,
      `Personal Zone-of-Proximal-Development (ZPD) insights and core-principle checks on ${SITE.name}.`,
    ),
    path: "/zpd",
    image: "/og/pages/daily.png",
    jsonLd: [
      breadcrumbLd([
        { name: SITE.name, path: "/" },
        { name: t("认知拓展", "ZPD"), path: "/zpd" },
      ], locale),
    ],
  });
}

export default function ZpdIndexPage() {
  const { items, total, domains } = useLoaderData<typeof loader>();
  const t = useT();
  const [selectedDomain, setSelectedDomain] = useState<string | null>(null);
  const visible = selectedDomain ? items.filter((item) => item.domain === selectedDomain) : items;

  const aside = (
    <>
      <AsideCard title={t("什么是 ZPD 认知拓展", "What is ZPD Expansion")}>
        <p className="text-ui-label leading-relaxed text-ink-3">
          {t(
            "基于维果茨基的「最近发展区」理论，结合日常工作线索与当日行业热点，主动暴露那些“你没想到去问、但稍微点拨就能内化”的底层原理与跨领域盲区。",
            "Grounded in Vygotsky's Zone of Proximal Development, combining daily work context and fresh industry signals to surface unknown unknowns just beyond your current boundary.",
          )}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line-soft pt-3.5 text-ui-caption">
          <div>
            <dt className="text-ink-4">{t("累计篇目", "Articles")}</dt>
            <dd className="mt-0.5 text-ui-heading-sm font-semibold text-ink">{total}</dd>
          </div>
          <div>
            <dt className="text-ink-4">{t("覆盖领域", "Domains")}</dt>
            <dd className="mt-0.5 text-ui-heading-sm font-semibold text-ink">{domains.length}</dd>
          </div>
        </dl>
      </AsideCard>
      <AsideCard title={t("每篇固定标准", "Editorial Standards")}>
        <ul className="space-y-2 text-ui-label leading-relaxed text-ink-3">
          <li>{t("· 贴着当前工作边界，不堆砌无关冷知识", "· Anchored to real work context, zero random trivia")}</li>
          <li>{t("· 全部附真实可核实的一手参考来源", "· Every claim backed by verifiable primary sources")}</li>
          <li>{t("· 文末 3 道具体、非开放的核心原理检验题", "· 3 concrete comprehension checks at the end")}</li>
          <li>{t("· 抽象机制按需附带交互式实验画布", "· Optional interactive sandbox demos for abstract mechanics")}</li>
        </ul>
      </AsideCard>
    </>
  );

  return (
    <>
      <PhoneBar title={t("认知拓展 · ZPD", "ZPD Insights")} />
      <ReadingLayout aside={aside}>
        <header className="border-b border-line pb-5">
          <Kicker>{t("最近发展区 · ZPD", "ZONE OF PROXIMAL DEVELOPMENT")}</Kicker>
          <h1 className="mt-2 text-ui-title-4 font-semibold tracking-tight text-ink">
            {t("认知盲区与底层原理归档", "Cognitive Blind Spots & Principles")}
          </h1>
          <p className="mt-2 text-ui-body-sm leading-relaxed text-ink-3">
            {t(
              "由个人记忆驱动生成、在本站统一阅读与沉淀；点击任意篇目即可阅读全文、核查一手出处并完成原理自测。",
              "Generated from personal memory and archived here for distraction-free reading, source verification, and self-checks.",
            )}
          </p>
          {domains.length > 1 && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedDomain(null)}
                className={`rounded-full px-3 py-1 text-ui-caption font-medium transition-colors ${
                  selectedDomain === null
                    ? "bg-accent text-accent-contrast"
                    : "border border-line bg-surface text-ink-3 hover:text-ink"
                }`}
              >
                {t(`全部 (${total})`, `All (${total})`)}
              </button>
              {domains.map((domain) => (
                <button
                  key={domain}
                  type="button"
                  onClick={() => setSelectedDomain(domain)}
                  className={`rounded-full px-3 py-1 text-ui-caption font-medium transition-colors ${
                    selectedDomain === domain
                      ? "bg-accent text-accent-contrast"
                      : "border border-line bg-surface text-ink-3 hover:text-ink"
                  }`}
                >
                  {domain}
                </button>
              ))}
            </div>
          )}
        </header>

        {visible.length === 0 ? (
          <EmptyState title={t("暂无认知拓展篇目", "No ZPD articles yet")}>
            {t(
              "当 Ray 结合你的记忆与当日热点生成新篇目并通过本地接口归档后，将按日期倒序展示在这里。",
              "Once Ray generates a new piece from your memory and daily signals and archives it via the local ingest API, it appears here newest first.",
            )}
          </EmptyState>
        ) : (
          <div className="divide-y divide-line-soft">
            {visible.map((item) => {
              const diff = DIFFICULTY_LABEL[item.difficulty];
              return (
                <article key={item.slug} className="py-5">
                  <div className="flex flex-wrap items-center gap-2 text-ui-caption text-ink-4">
                    <time className="font-mono">{item.publishedDate}</time>
                    <Badge tone="neutral">{item.domain}</Badge>
                    <Badge tone={diff.tone}>{t(diff.text)}</Badge>
                    {item.hasInteractive && <Badge tone="selected">{t("交互实验", "Interactive")}</Badge>}
                  </div>
                  <h2 className="mt-2 text-ui-heading font-semibold leading-snug text-ink">
                    <IntentLink
                      viewTransition
                      to={`/zpd/${item.slug}`}
                      className="transition-colors hover:text-accent"
                    >
                      {item.title}
                    </IntentLink>
                  </h2>
                  {item.subtitle && (
                    <p className="mt-1 text-ui-label text-ink-3">{item.subtitle}</p>
                  )}
                  <p className="mt-2 text-ui-body-sm leading-relaxed text-ink-2">{item.summary}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-ui-caption text-ink-4">
                    <span>{t(`${item.sourceCount} 条一手来源`, `${item.sourceCount} sources`)}</span>
                    <span>{t(`${item.questionCount} 道原理检验题`, `${item.questionCount} checks`)}</span>
                    {item.triggerContext && (
                      <span className="truncate">
                        {t("触发线索：", "Trigger: ")}
                        {item.triggerContext}
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </ReadingLayout>
    </>
  );
}
