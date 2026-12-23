CREATE TABLE IF NOT EXISTS zpd_articles (
  id bigserial PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  published_date text NOT NULL,
  title text NOT NULL,
  subtitle text,
  summary text NOT NULL,
  domain text NOT NULL DEFAULT '跨领域',
  difficulty text NOT NULL DEFAULT 'medium',
  trigger_context text,
  body_markdown text NOT NULL,
  sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  demo_markup text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
