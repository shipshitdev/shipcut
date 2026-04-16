import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { findCachedSourceMediaPath } from './source';

const tempDirs: string[] = [];

function createTempDir(prefix: string): string {
  const tempRoot = path.resolve(import.meta.dirname, '../../../tmp/tests/transcript');
  fs.mkdirSync(tempRoot, { recursive: true });
  return fs.mkdtempSync(path.join(tempRoot, prefix));
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('findCachedSourceMediaPath', () => {
  it('returns a cached source media file when present', () => {
    const workspaceDir = createTempDir('shipcut-transcript-');
    tempDirs.push(workspaceDir);

    const sourcePath = path.join(workspaceDir, 'source.mp4');
    fs.writeFileSync(sourcePath, 'video');

    expect(findCachedSourceMediaPath(workspaceDir)).toBe(sourcePath);
  });

  it('ignores partial downloads and unsupported files', () => {
    const workspaceDir = createTempDir('shipcut-transcript-');
    tempDirs.push(workspaceDir);

    fs.writeFileSync(path.join(workspaceDir, 'source.mp4.part'), 'partial');
    fs.writeFileSync(path.join(workspaceDir, 'notes.txt'), 'notes');

    expect(findCachedSourceMediaPath(workspaceDir)).toBeNull();
  });
});
