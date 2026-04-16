import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { writeSrt } from './subtitles';

describe('writeSrt', () => {
  it('creates an srt file', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shipcut-srt-'));
    const outputPath = path.join(tempDir, 'clip.srt');

    writeSrt(
      [
        {
          id: '1',
          startSec: 10,
          endSec: 12,
          text: 'hello there',
          words: [],
        },
      ],
      outputPath,
      10,
    );

    expect(fs.readFileSync(outputPath, 'utf8')).toContain('hello there');
  });
});
