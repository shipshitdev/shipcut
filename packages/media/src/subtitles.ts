import fs from 'node:fs';
import { formatSeconds, type TranscriptSegment } from '@shipcut/shared';

function formatSrtTimestamp(totalSeconds: number): string {
  const [hours, minutes, seconds] = formatSeconds(totalSeconds).split(':');
  if (seconds === undefined) {
    return `00:${hours}:${minutes},000`;
  }
  return `${hours}:${minutes}:${seconds},000`;
}

export function writeSrt(
  segments: TranscriptSegment[],
  outputPath: string,
  offsetSec = 0,
): string {
  const body = segments
    .map((segment, index) => {
      const start = Math.max(0, segment.startSec - offsetSec);
      const end = Math.max(start + 0.4, segment.endSec - offsetSec);
      return [
        String(index + 1),
        `${formatSrtTimestamp(start)} --> ${formatSrtTimestamp(end)}`,
        segment.text,
        '',
      ].join('\n');
    })
    .join('\n');

  fs.writeFileSync(outputPath, body);
  return outputPath;
}
