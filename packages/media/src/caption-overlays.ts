import path from 'node:path';
import type { TranscriptSegment } from '@shipcut/shared';

export type CaptionOverlayCard = {
  inputIndex: number;
  imagePath: string;
  startSec: number;
  endSec: number;
  text: string;
};

function normalizeCaptionText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export function buildCaptionOverlayCards(
  segments: TranscriptSegment[],
  outputDir: string,
  clipId: string,
  offsetSec = 0,
): CaptionOverlayCard[] {
  return segments
    .map((segment, index) => {
      const text = normalizeCaptionText(segment.text);
      if (!text) return null;

      const startSec = Math.max(0, segment.startSec - offsetSec);
      const endSec = Math.max(startSec + 0.4, segment.endSec - offsetSec);

      return {
        inputIndex: index + 1,
        imagePath: path.join(
          outputDir,
          `${clipId}-caption-${String(index + 1).padStart(2, '0')}.png`,
        ),
        startSec,
        endSec,
        text,
      } satisfies CaptionOverlayCard;
    })
    .filter((card): card is CaptionOverlayCard => card !== null);
}

function formatEnableTime(value: number): string {
  return value.toFixed(3).replace(/\.?0+$/, '');
}

export function buildCaptionOverlayFilter(
  cards: CaptionOverlayCard[],
  subtitleMargin: number,
  baseVideoFilter: string,
): { filterComplex: string; outputLabel: string } {
  let currentLabel = '[base0]';
  const parts = [`[0:v]${baseVideoFilter}${currentLabel}`];

  for (const card of cards) {
    const cardLabel = `[card${card.inputIndex}]`;
    const nextLabel = `[base${card.inputIndex}]`;
    parts.push(`[${card.inputIndex}:v]format=rgba${cardLabel}`);
    parts.push(
      `${currentLabel}${cardLabel}overlay=x=(W-w)/2:y=H-h-${subtitleMargin}:enable='between(t\\,${formatEnableTime(card.startSec)}\\,${formatEnableTime(card.endSec)})'${nextLabel}`,
    );
    currentLabel = nextLabel;
  }

  return {
    filterComplex: parts.join(';'),
    outputLabel: currentLabel,
  };
}
