export interface ZpdSource {
  title: string;
  url: string;
  note?: string;
}

export interface ZpdQuestion {
  prompt: string;
  answer: string;
  hint?: string;
}

export type ZpdDifficulty = "intro" | "medium" | "deep";

export interface ZpdArticleSummary {
  id: number;
  slug: string;
  publishedDate: string;
  title: string;
  subtitle: string | null;
  summary: string;
  domain: string;
  difficulty: ZpdDifficulty;
  triggerContext: string | null;
  sourceCount: number;
  questionCount: number;
  hasInteractive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ZpdArticleDetail extends ZpdArticleSummary {
  bodyMarkdown: string;
  sources: ZpdSource[];
  questions: ZpdQuestion[];
  demoMarkup: string | null;
}

export interface ZpdListResponse {
  items: ZpdArticleSummary[];
  total: number;
  domains: string[];
}

export interface ZpdIngestPayload {
  slug: string;
  publishedDate: string;
  title: string;
  subtitle?: string | null;
  summary: string;
  domain?: string;
  difficulty?: ZpdDifficulty;
  triggerContext?: string | null;
  bodyMarkdown: string;
  sources: ZpdSource[];
  questions?: ZpdQuestion[];
  demoMarkup?: string | null;
}
