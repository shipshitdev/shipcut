import { slugify, type TranscriptArtifact, type TranscriptSegment } from '@shipcut/shared';

function parseTimestamp(value: string): number {
  const [left, millis] = value.trim().split('.');
  const parts = left.split(':').map((part) => Number(part));
  const seconds = parts.reduce((acc, part) => acc * 60 + part, 0);
  return seconds + Number(millis ?? '0') / 1000;
}

function cleanCueText(lines: string[]): string {
  return lines
    .join(' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseVtt(vtt: string, sourcePath: string): TranscriptArtifact {
  const lines = vtt.replace(/\r/g, '').split('\n');
  const segments: TranscriptSegment[] = [];

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]?.trim();
    if (!line || !line.includes('-->')) continue;

    const [startRaw, endRaw] = line.split('-->');
    const startSec = parseTimestamp(startRaw);
    const endSec = parseTimestamp(endRaw.trim().split(/\s+/)[0] ?? endRaw.trim());
    const cueLines: string[] = [];
    let cursor = index + 1;

    while (cursor < lines.length && lines[cursor].trim() !== '') {
      cueLines.push(lines[cursor]);
      cursor += 1;
    }

    const text = cleanCueText(cueLines);
    if (text) {
      segments.push({
        id: slugify(`${startSec}-${text.slice(0, 32)}`),
        startSec,
        endSec,
        text,
        words: text.split(/\s+/),
      });
    }

    index = cursor;
  }

  return {
    language: 'en',
    source: 'youtube-subtitles',
    segments,
    sourcePath,
  };
}
