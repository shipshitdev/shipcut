import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  localTranscriptCachePath,
  readCachedLocalTranscript,
  resolveLocalTranscriptionBackend,
  resolveLocalTranscriptionPackages,
} from './local-whisper';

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

describe('readCachedLocalTranscript', () => {
  it('rehydrates a cached local-whisper transcript artifact', () => {
    const workspaceDir = createTempDir('shipcut-whisper-');
    tempDirs.push(workspaceDir);

    fs.writeFileSync(
      localTranscriptCachePath(workspaceDir),
      JSON.stringify({
        language: 'fr',
        segments: [
          { start: 0, end: 2.5, text: ' Bonjour le monde ' },
          { start: 2.5, end: 5, text: '' },
        ],
      }),
    );

    expect(readCachedLocalTranscript(workspaceDir)).toEqual({
      language: 'fr',
      source: 'local-whisper',
      sourcePath: localTranscriptCachePath(workspaceDir),
      segments: [
        {
          id: 'segment-1',
          startSec: 0,
          endSec: 2.5,
          text: 'Bonjour le monde',
          words: ['Bonjour', 'le', 'monde'],
        },
      ],
    });
  });
});

describe('resolveLocalTranscriptionBackend', () => {
  it('prefers mlx on Apple silicon', () => {
    expect(resolveLocalTranscriptionBackend('darwin', 'arm64')).toBe('mlx');
    expect(resolveLocalTranscriptionPackages('mlx')).toEqual(['mlx-whisper']);
  });

  it('falls back to faster-whisper elsewhere', () => {
    expect(resolveLocalTranscriptionBackend('linux', 'x64')).toBe('faster-whisper');
    expect(resolveLocalTranscriptionBackend('darwin', 'x64')).toBe('faster-whisper');
    expect(resolveLocalTranscriptionPackages('faster-whisper')).toEqual(['faster-whisper']);
  });
});
