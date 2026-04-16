import fs from 'node:fs';
import path from 'node:path';
import { type ShipcutDiagnosticsSink, type TranscriptArtifact, type TranscriptSegment } from '@shipcut/shared';
import { runCommand } from './command';

type WhisperJson = {
  language?: string;
  segments?: Array<{
    start: number;
    end: number;
    text: string;
  }>;
};

export async function transcribeLocally(
  sourceVideoPath: string,
  repoRoot: string,
  workspaceDir: string,
  diagnostics?: ShipcutDiagnosticsSink,
): Promise<TranscriptArtifact> {
  const outputPath = path.join(workspaceDir, 'transcript.local.json');

  await runCommand(
    'uv',
    [
      'run',
      '--with',
      'faster-whisper',
      'python',
      path.join(repoRoot, 'scripts', 'transcribe_local.py'),
      sourceVideoPath,
      outputPath,
    ],
    workspaceDir,
    diagnostics,
  );

  const payload = JSON.parse(fs.readFileSync(outputPath, 'utf8')) as WhisperJson;
  const segments: TranscriptSegment[] = (payload.segments ?? [])
    .map((segment, index) => {
      const text = segment.text.trim();
      if (!text) return null;
      return {
        id: `segment-${index + 1}`,
        startSec: segment.start,
        endSec: segment.end,
        text,
        words: text.split(/\s+/),
      };
    })
    .filter((segment): segment is TranscriptSegment => Boolean(segment));

  return {
    language: payload.language ?? 'en',
    source: 'local-whisper',
    segments,
    sourcePath: outputPath,
  };
}
