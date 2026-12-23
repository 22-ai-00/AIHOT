CREATE INDEX CONCURRENTLY IF NOT EXISTS zpd_articles_published_idx
  ON zpd_articles (published_date DESC, created_at DESC);
