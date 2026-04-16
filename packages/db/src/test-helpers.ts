import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { JobStore, closeDatabase } from './index';
import { migrate } from './schema';

export function createTestDb(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  migrate(db);
  return db;
}

export function createTempStore(): { store: JobStore; dataDir: string } {
  closeDatabase();
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shipcut-db-'));
  return {
    store: new JobStore(dataDir),
    dataDir,
  };
}
