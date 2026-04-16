import fs from 'node:fs';
import path from 'node:path';
import { type ShipcutDiagnosticsSink, type SourceInput, type TranscriptArtifact } from '@shipcut/shared';
import { transcribeLocally } from './local-whisper';
import { fetchYoutubeVtt, prepareSourceMedia, type PreparedSource } from './source';
import { parseVtt } from './vtt';

export type TranscriptResolution = {
  prepared: PreparedSource;
  transcript: TranscriptArtifact;
};

export type ResolveTranscriptOptions = {
  signal?: AbortSignal;
  onSpawn?: (pid: number) => void;
};

export async function resolveTranscript(
  input: SourceInput,
  repoRoot: string,
  workspaceDir: string,
  diagnostics?: ShipcutDiagnosticsSink,
  options: ResolveTranscriptOptions = {},
): Promise<TranscriptResolution> {
  fs.mkdirSync(workspaceDir, { recursive: true });
  const prepared = await prepareSourceMedia(input, workspaceDir, diagnostics);

  if (input.type === 'youtube') {
    const subtitlePath = await fetchYoutubeVtt(input.url, workspaceDir, diagnostics);
    if (subtitlePath) {
      const transcript = parseVtt(fs.readFileSync(subtitlePath, 'utf8'), subtitlePath);
      return { prepared, transcript };
    }
  }

  const transcript = await transcribeLocally(
    prepared.sourceVideoPath,
    repoRoot,
    workspaceDir,
    diagnostics,
    options,
  );
  return { prepared, transcript };
}

export function findRepoRoot(fromDir: string): string {
  return path.resolve(fromDir, '..', '..');
}

export { fetchYoutubeMetadata, prepareSourceMedia } from './source';
export { parseVtt } from './vtt';
