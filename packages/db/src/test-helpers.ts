import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { closeDatabase, JobStore } from './index';
import { migrate } from './schema';

function createTempDir(prefix: string): string {
  const tempRoot = path.resolve(import.meta.dirname, '../../../tmp/tests/db');
  fs.mkdirSync(tempRoot, { recursive: true });
  return fs.mkdtempSync(path.join(tempRoot, prefix));
}

export function createTestDb(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  migrate(db);
  return db;
}

export function createTempStore(): { store: JobStore; dataDir: string } {
  closeDatabase();
  const dataDir = createTempDir('shipcut-db-');
  return {
    store: new JobStore(dataDir),
    dataDir,
  };
}
