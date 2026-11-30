import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildCaptionOverlayCards, buildCaptionOverlayFilter } from './caption-overlays';
import { buildSubtitleFilter, parseFfmpegFilterList } from './index';
import { writeSrt } from './subtitles';

function createTempDir(prefix: string): string {
  const tempRoot = path.resolve(import.meta.dirname, '../../../tmp/tests/media');
  fs.mkdirSync(tempRoot, { recursive: true });
  return fs.mkdtempSync(path.join(tempRoot, prefix));
}

describe('writeSrt', () => {
  it('creates an srt file', () => {
    const tempDir = createTempDir('shipcut-srt-');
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

  it('builds an ffmpeg subtitle filter with explicit filename and escaped style payload', () => {
    const filter = buildSubtitleFilter('/repo/tmp/example captions.srt', 120);

    expect(filter).toContain("subtitles=filename='/repo/tmp/example captions.srt'");
    expect(filter).toContain(
      "force_style='Fontsize=18\\,PrimaryColour=&Hffffff\\,BackColour=&H66000000\\,BorderStyle=4\\,MarginV=120\\,Alignment=2'",
    );
  });

  it('builds overlay caption cards with clip-relative timing', () => {
    const tempDir = createTempDir('shipcut-overlay-');
    const cards = buildCaptionOverlayCards(
      [
        {
          id: '1',
          startSec: 12,
          endSec: 14,
          text: ' First caption line ',
          words: [],
        },
        {
          id: '2',
          startSec: 14,
          endSec: 17,
          text: 'Second caption',
          words: [],
        },
      ],
      tempDir,
      'clip-1',
      10,
    );

    expect(cards).toHaveLength(2);
    expect(cards[0]).toMatchObject({
      inputIndex: 1,
      startSec: 2,
      endSec: 4,
      text: 'First caption line',
    });
    expect(cards[0]?.imagePath).toContain('clip-1-caption-01.png');
  });

  it('builds an overlay filter graph for caption cards', () => {
    const { filterComplex, outputLabel } = buildCaptionOverlayFilter(
      [
        {
          inputIndex: 1,
          imagePath: '/repo/tmp/clip-1-caption-01.png',
          startSec: 0,
          endSec: 2.4,
          text: 'hello',
        },
        {
          inputIndex: 2,
          imagePath: '/repo/tmp/clip-1-caption-02.png',
          startSec: 2.4,
          endSec: 4.9,
          text: 'world',
        },
      ],
      120,
      'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920',
    );

    expect(filterComplex).toContain(
      '[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920[base0]',
    );
    expect(filterComplex).toContain(
      "[base0][card1]overlay=x=(W-w)/2:y=H-h-120:enable='between(t\\,0\\,2.4)'[base1]",
    );
    expect(filterComplex).toContain(
      "[base1][card2]overlay=x=(W-w)/2:y=H-h-120:enable='between(t\\,2.4\\,4.9)'[base2]",
    );
    expect(outputLabel).toBe('[base2]');
  });

  it('parses ffmpeg filter names from the filter list output', () => {
    const filters = parseFfmpegFilterList(`
 .. crop              V->V       Crop the input video.
 TS overlay           VV->V      Overlay a video source on top of the input.
 .. color             |->V       Provide an uniformly colored input.
`);

    expect(filters.has('crop')).toBe(true);
    expect(filters.has('overlay')).toBe(true);
    expect(filters.has('color')).toBe(true);
    expect(filters.has('subtitles')).toBe(false);
  });
});
