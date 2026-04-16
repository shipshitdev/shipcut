import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { migrate } from './schema';

describe('migrate', () => {
  it('creates the sqlite schema and records schema version', () => {
    const db = new DatabaseSync(':memory:');
    migrate(db);

    const tableNames = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name ASC")
      .all() as { name: string }[];

    expect(tableNames.map((row) => row.name)).toEqual(
      expect.arrayContaining([
        'activities',
        'captions',
        'highlights',
        'job_tasks',
        'jobs',
        'longform_plans',
        'longform_segments',
        'monitor_entries',
        'narrative_sections',
        'publish_artifacts',
        'renders',
        'schema_version',
        'settings',
        'short_plans',
        'sources',
        'transcript_segments',
        'transcripts',
      ]),
    );

    const version = db.prepare('SELECT version FROM schema_version').get() as { version: number };
    expect(version.version).toBe(1);
  });

  it('is idempotent', () => {
    const db = new DatabaseSync(':memory:');
    migrate(db);

    expect(() => migrate(db)).not.toThrow();
  });
});
