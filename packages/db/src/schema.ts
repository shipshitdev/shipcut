import type { DatabaseSync } from 'node:sqlite';

export function migrate(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_version (
      version INTEGER NOT NULL PRIMARY KEY
    );

    CREATE TABLE IF NOT EXISTS sources (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      youtube_url TEXT,
      file_path TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      source_id TEXT NOT NULL REFERENCES sources(id),
      title TEXT NOT NULL,
      source_description TEXT,
      thumbnail_url TEXT,
      workspace_dir TEXT NOT NULL,
      stage TEXT NOT NULL,
      error TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    CREATE TABLE IF NOT EXISTS transcripts (
      job_id TEXT PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE,
      language TEXT NOT NULL,
      source TEXT NOT NULL,
      source_path TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    CREATE TABLE IF NOT EXISTS transcript_segments (
      row_id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      segment_id TEXT NOT NULL,
      position INTEGER NOT NULL,
      start_sec REAL NOT NULL,
      end_sec REAL NOT NULL,
      text TEXT NOT NULL,
      words_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS narrative_sections (
      row_id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      section_id TEXT NOT NULL,
      position INTEGER NOT NULL,
      start_sec REAL NOT NULL,
      end_sec REAL NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      score REAL NOT NULL,
      keywords_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS highlights (
      row_id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      highlight_id TEXT NOT NULL,
      position INTEGER NOT NULL,
      start_sec REAL NOT NULL,
      end_sec REAL NOT NULL,
      duration_sec REAL NOT NULL,
      title TEXT NOT NULL,
      hook TEXT NOT NULL,
      score REAL NOT NULL,
      captions_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS longform_plans (
      job_id TEXT PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE,
      target_duration_sec INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS longform_segments (
      row_id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      segment_id TEXT NOT NULL,
      position INTEGER NOT NULL,
      start_sec REAL NOT NULL,
      end_sec REAL NOT NULL,
      title TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS short_plans (
      row_id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      plan_id TEXT NOT NULL,
      position INTEGER NOT NULL,
      target_duration_sec INTEGER NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      start_sec REAL NOT NULL,
      end_sec REAL NOT NULL,
      captions_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS renders (
      row_id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      render_id TEXT NOT NULL,
      position INTEGER NOT NULL,
      kind TEXT NOT NULL,
      target TEXT NOT NULL,
      output_path TEXT NOT NULL,
      duration_sec REAL NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      thumbnail_text TEXT
    );

    CREATE TABLE IF NOT EXISTS captions (
      row_id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      render_row_id TEXT NOT NULL UNIQUE REFERENCES renders(row_id) ON DELETE CASCADE,
      path TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    CREATE TABLE IF NOT EXISTS publish_artifacts (
      row_id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      position INTEGER NOT NULL,
      target TEXT NOT NULL,
      upload_url TEXT NOT NULL,
      status TEXT NOT NULL,
      artifact_path TEXT NOT NULL,
      metadata_path TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activities (
      row_id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      activity_id TEXT NOT NULL,
      position INTEGER NOT NULL,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      detail TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_jobs_created ON jobs(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_jobs_updated ON jobs(updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_segments_job ON transcript_segments(job_id, position);
    CREATE INDEX IF NOT EXISTS idx_sections_job ON narrative_sections(job_id, position);
    CREATE INDEX IF NOT EXISTS idx_highlights_job ON highlights(job_id, position);
    CREATE INDEX IF NOT EXISTS idx_longform_segments_job ON longform_segments(job_id, position);
    CREATE INDEX IF NOT EXISTS idx_short_plans_job ON short_plans(job_id, position);
    CREATE INDEX IF NOT EXISTS idx_renders_job ON renders(job_id, position);
    CREATE INDEX IF NOT EXISTS idx_publish_artifacts_job ON publish_artifacts(job_id, position);
    CREATE INDEX IF NOT EXISTS idx_activities_job ON activities(job_id, position);

    INSERT OR IGNORE INTO schema_version (version) VALUES (1);
  `);
}
