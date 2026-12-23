import { sql } from "@aihot/backend/db";
import type {
  ZpdArticleDetail,
  ZpdArticleSummary,
  ZpdDifficulty,
  ZpdIngestPayload,
  ZpdListResponse,
  ZpdQuestion,
  ZpdSource,
} from "../types.ts";

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,95}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DIFFICULTIES = new Set<ZpdDifficulty>(["intro", "medium", "deep"]);
const MAX_DEMO_BYTES = 300_000;

export class ZpdValidationError extends Error {
  readonly status = 400;
  constructor(message: string) {
    super(message);
    this.name = "ZpdValidationError";
  }
}

interface ZpdRow {
  id: number;
  slug: string;
  published_date: string;
  title: string;
  subtitle: string | null;
  summary: string;
  domain: string;
  difficulty: string;
  trigger_context: string | null;
  body_markdown: string;
  sources: unknown;
  questions: unknown;
  demo_markup: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

function asIso(v: Date | string): string {
  return v instanceof Date ? v.toISOString() : String(v);
}

function parseJsonArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function normalizeDifficulty(raw: string): ZpdDifficulty {
  return DIFFICULTIES.has(raw as ZpdDifficulty) ? (raw as ZpdDifficulty) : "medium";
}

function rowToSummary(r: ZpdRow): ZpdArticleSummary {
  const sources = parseJsonArray<ZpdSource>(r.sources);
  const questions = parseJsonArray<ZpdQuestion>(r.questions);
  return {
    id: Number(r.id),
    slug: r.slug,
    publishedDate: r.published_date,
    title: r.title,
    subtitle: r.subtitle ?? null,
    summary: r.summary,
    domain: r.domain,
    difficulty: normalizeDifficulty(r.difficulty),
    triggerContext: r.trigger_context ?? null,
    sourceCount: sources.length,
    questionCount: questions.length,
    hasInteractive: Boolean(r.demo_markup && r.demo_markup.trim().length > 0),
    createdAt: asIso(r.created_at),
    updatedAt: asIso(r.updated_at),
  };
}

function rowToDetail(r: ZpdRow): ZpdArticleDetail {
  return {
    ...rowToSummary(r),
    bodyMarkdown: r.body_markdown,
    sources: parseJsonArray<ZpdSource>(r.sources),
    questions: parseJsonArray<ZpdQuestion>(r.questions),
    demoMarkup: r.demo_markup ?? null,
  };
}

function validHttpUrl(raw: string): string {
  const trimmed = raw.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ZpdValidationError(`invalid source url: ${trimmed}`);
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new ZpdValidationError(`source url must use http(s): ${trimmed}`);
  }
  return parsed.toString();
}

export function validateZpdPayload(input: unknown): ZpdIngestPayload {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new ZpdValidationError("payload must be a JSON object");
  }
  const obj = input as Record<string, unknown>;
  const slug = typeof obj.slug === "string" ? obj.slug.trim().toLowerCase() : "";
  if (!SLUG_RE.test(slug)) {
    throw new ZpdValidationError("slug must match ^[a-z0-9][a-z0-9-]{1,95}$");
  }
  const publishedDate = typeof obj.publishedDate === "string" ? obj.publishedDate.trim() : "";
  if (!DATE_RE.test(publishedDate)) {
    throw new ZpdValidationError("publishedDate must be YYYY-MM-DD");
  }
  const title = typeof obj.title === "string" ? obj.title.trim() : "";
  if (!title || title.length > 200) {
    throw new ZpdValidationError("title is required (<= 200 chars)");
  }
  const summary = typeof obj.summary === "string" ? obj.summary.trim() : "";
  if (!summary || summary.length > 1000) {
    throw new ZpdValidationError("summary is required (<= 1000 chars)");
  }
  const bodyMarkdown = typeof obj.bodyMarkdown === "string" ? obj.bodyMarkdown.trim() : "";
  if (!bodyMarkdown) {
    throw new ZpdValidationError("bodyMarkdown is required");
  }
  const subtitle = typeof obj.subtitle === "string" && obj.subtitle.trim() ? obj.subtitle.trim().slice(0, 300) : null;
  const domain = typeof obj.domain === "string" && obj.domain.trim() ? obj.domain.trim().slice(0, 60) : "跨领域";
  const rawDiff = typeof obj.difficulty === "string" ? obj.difficulty.trim().toLowerCase() : "medium";
  if (!DIFFICULTIES.has(rawDiff as ZpdDifficulty)) {
    throw new ZpdValidationError("difficulty must be intro, medium, or deep");
  }
  const triggerContext = typeof obj.triggerContext === "string" && obj.triggerContext.trim()
    ? obj.triggerContext.trim().slice(0, 300)
    : null;

  if (!Array.isArray(obj.sources) || obj.sources.length === 0) {
    throw new ZpdValidationError("at least one verifiable source is required");
  }
  const sources: ZpdSource[] = obj.sources.map((entry, idx) => {
    if (!entry || typeof entry !== "object") throw new ZpdValidationError(`sources[${idx}] must be an object`);
    const s = entry as Record<string, unknown>;
    const stitle = typeof s.title === "string" ? s.title.trim() : "";
    const surl = typeof s.url === "string" ? validHttpUrl(s.url) : "";
    if (!stitle || !surl) throw new ZpdValidationError(`sources[${idx}] requires title and url`);
    const note = typeof s.note === "string" && s.note.trim() ? s.note.trim().slice(0, 240) : undefined;
    return note ? { title: stitle.slice(0, 200), url: surl, note } : { title: stitle.slice(0, 200), url: surl };
  });

  const questions: ZpdQuestion[] = [];
  if (obj.questions !== undefined) {
    if (!Array.isArray(obj.questions)) throw new ZpdValidationError("questions must be an array");
    for (const [idx, entry] of obj.questions.entries()) {
      if (!entry || typeof entry !== "object") throw new ZpdValidationError(`questions[${idx}] must be an object`);
      const q = entry as Record<string, unknown>;
      const prompt = typeof q.prompt === "string" ? q.prompt.trim() : "";
      const answer = typeof q.answer === "string" ? q.answer.trim() : "";
      if (!prompt || !answer) throw new ZpdValidationError(`questions[${idx}] requires prompt and answer`);
      const hint = typeof q.hint === "string" && q.hint.trim() ? q.hint.trim().slice(0, 300) : undefined;
      questions.push(hint ? { prompt, answer, hint } : { prompt, answer });
    }
  }

  let demoMarkup: string | null = null;
  if (typeof obj.demoMarkup === "string" && obj.demoMarkup.trim()) {
    if (Buffer.byteLength(obj.demoMarkup, "utf8") > MAX_DEMO_BYTES) {
      throw new ZpdValidationError(`demoMarkup exceeds ${MAX_DEMO_BYTES} bytes`);
    }
    demoMarkup = obj.demoMarkup;
  }

  return {
    slug,
    publishedDate,
    title,
    subtitle,
    summary,
    domain,
    difficulty: rawDiff as ZpdDifficulty,
    triggerContext,
    bodyMarkdown,
    sources,
    questions,
    demoMarkup,
  };
}

export async function listZpdArticles(opts: { limit?: number; domain?: string | null } = {}): Promise<ZpdListResponse> {
  const limit = Math.max(1, Math.min(200, Math.floor(opts.limit ?? 50)));
  const domain = opts.domain?.trim() || null;
  const rows = domain
    ? await sql<ZpdRow[]>`
        SELECT id, slug, published_date, title, subtitle, summary, domain, difficulty,
               trigger_context, body_markdown, sources, questions, demo_markup, created_at, updated_at
        FROM zpd_articles
        WHERE domain = ${domain}
        ORDER BY published_date DESC, created_at DESC
        LIMIT ${limit}`
    : await sql<ZpdRow[]>`
        SELECT id, slug, published_date, title, subtitle, summary, domain, difficulty,
               trigger_context, body_markdown, sources, questions, demo_markup, created_at, updated_at
        FROM zpd_articles
        ORDER BY published_date DESC, created_at DESC
        LIMIT ${limit}`;
  const [countRow] = domain
    ? await sql<{ total: number }[]>`SELECT count(*)::int AS total FROM zpd_articles WHERE domain = ${domain}`
    : await sql<{ total: number }[]>`SELECT count(*)::int AS total FROM zpd_articles`;
  const domainRows = await sql<{ domain: string }[]>`
    SELECT DISTINCT domain FROM zpd_articles ORDER BY domain ASC`;
  return {
    items: rows.map(rowToSummary),
    total: Number(countRow?.total ?? 0),
    domains: domainRows.map((d) => d.domain),
  };
}

export async function getZpdArticle(slug: string): Promise<ZpdArticleDetail | null> {
  const clean = slug.trim().toLowerCase();
  if (!SLUG_RE.test(clean)) return null;
  const [row] = await sql<ZpdRow[]>`
    SELECT id, slug, published_date, title, subtitle, summary, domain, difficulty,
           trigger_context, body_markdown, sources, questions, demo_markup, created_at, updated_at
    FROM zpd_articles
    WHERE slug = ${clean}
    LIMIT 1`;
  return row ? rowToDetail(row) : null;
}

export async function upsertZpdArticle(raw: unknown): Promise<{ article: ZpdArticleDetail; created: boolean }> {
  const data = validateZpdPayload(raw);
  const existing = await sql<{ id: number }[]>`SELECT id FROM zpd_articles WHERE slug = ${data.slug} LIMIT 1`;
  const sourcesJson = JSON.stringify(data.sources);
  const questionsJson = JSON.stringify(data.questions ?? []);
  const [row] = await sql<ZpdRow[]>`
    INSERT INTO zpd_articles (
      slug, published_date, title, subtitle, summary, domain, difficulty,
      trigger_context, body_markdown, sources, questions, demo_markup
    )
    VALUES (
      ${data.slug}, ${data.publishedDate}, ${data.title}, ${data.subtitle ?? null},
      ${data.summary}, ${data.domain ?? "跨领域"}, ${data.difficulty ?? "medium"},
      ${data.triggerContext ?? null}, ${data.bodyMarkdown},
      ${sourcesJson}::jsonb, ${questionsJson}::jsonb, ${data.demoMarkup ?? null}
    )
    ON CONFLICT (slug) DO UPDATE SET
      published_date = EXCLUDED.published_date,
      title = EXCLUDED.title,
      subtitle = EXCLUDED.subtitle,
      summary = EXCLUDED.summary,
      domain = EXCLUDED.domain,
      difficulty = EXCLUDED.difficulty,
      trigger_context = EXCLUDED.trigger_context,
      body_markdown = EXCLUDED.body_markdown,
      sources = EXCLUDED.sources,
      questions = EXCLUDED.questions,
      demo_markup = EXCLUDED.demo_markup,
      updated_at = now()
    RETURNING id, slug, published_date, title, subtitle, summary, domain, difficulty,
              trigger_context, body_markdown, sources, questions, demo_markup, created_at, updated_at`;
  if (!row) throw new Error("failed to upsert zpd article");
  return { article: rowToDetail(row), created: existing.length === 0 };
}

export async function deleteZpdArticle(slug: string): Promise<boolean> {
  const clean = slug.trim().toLowerCase();
  if (!SLUG_RE.test(clean)) return false;
  const rows = await sql<{ id: number }[]>`DELETE FROM zpd_articles WHERE slug = ${clean} RETURNING id`;
  return rows.length > 0;
}
