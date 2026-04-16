import fs from 'node:fs';
import path from 'node:path';
import { type ShipcutDiagnosticsSink, type TranscriptArtifact, type TranscriptSegment } from '@shipcut/shared';
import { emitDiagnostic } from '@shipcut/shared';
import { runCommand } from './command';

type WhisperJson = {
  language?: string;
  segments?: Array<{
    start: number;
    end: number;
    text: string;
  }>;
};

export type LocalTranscriptionBackend = 'mlx' | 'faster-whisper';
export type LocalTranscriptionRunOptions = {
  signal?: AbortSignal;
  onSpawn?: (pid: number) => void;
};

const APPLE_SILICON_BACKEND: LocalTranscriptionBackend = 'mlx';
const DEFAULT_BACKEND: LocalTranscriptionBackend = 'faster-whisper';

export function resolveLocalTranscriptionBackend(
  platform = process.platform,
  arch = process.arch,
): LocalTranscriptionBackend {
  if (platform === 'darwin' && arch === 'arm64') {
    return APPLE_SILICON_BACKEND;
  }

  return DEFAULT_BACKEND;
}

export function resolveLocalTranscriptionPackages(
  backend: LocalTranscriptionBackend,
): string[] {
  if (backend === 'mlx') {
    return ['mlx-whisper'];
  }

  return ['faster-whisper'];
}

function whisperJsonToTranscript(outputPath: string, payload: WhisperJson): TranscriptArtifact {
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

export function localTranscriptCachePath(workspaceDir: string): string {
  return path.join(workspaceDir, 'transcript.local.json');
}

export function readCachedLocalTranscript(workspaceDir: string): TranscriptArtifact | null {
  const outputPath = localTranscriptCachePath(workspaceDir);
  if (!fs.existsSync(outputPath)) return null;

  const payload = JSON.parse(fs.readFileSync(outputPath, 'utf8')) as WhisperJson;
  return whisperJsonToTranscript(outputPath, payload);
}

export async function transcribeLocally(
  sourceVideoPath: string,
  repoRoot: string,
  workspaceDir: string,
  diagnostics?: ShipcutDiagnosticsSink,
  options: LocalTranscriptionRunOptions = {},
): Promise<TranscriptArtifact> {
  const outputPath = localTranscriptCachePath(workspaceDir);
  const cachedTranscript = readCachedLocalTranscript(workspaceDir);
  if (cachedTranscript) {
    return cachedTranscript;
  }

  const preferredBackend = resolveLocalTranscriptionBackend();
  const backends: LocalTranscriptionBackend[] =
    preferredBackend === 'mlx' ? ['mlx', 'faster-whisper'] : [preferredBackend];

  let lastError: Error | null = null;

  for (const backend of backends) {
    try {
      await runCommand(
        'uv',
        [
          'run',
          ...resolveLocalTranscriptionPackages(backend).flatMap((pkg) => ['--with', pkg]),
          'python',
          path.join(repoRoot, 'scripts', 'transcribe_local.py'),
          sourceVideoPath,
          outputPath,
          backend,
        ],
        workspaceDir,
        diagnostics,
        options,
      );
      lastError = null;
      break;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      emitDiagnostic(diagnostics, {
        type: 'transcript.backend_failed',
        level: 'warn',
        payload: {
          backend,
          sourceVideoPath,
          outputPath,
          message: lastError.message,
        },
      });
    }
  }

  if (lastError) {
    throw lastError;
  }

  const payload = JSON.parse(fs.readFileSync(outputPath, 'utf8')) as WhisperJson;
  return whisperJsonToTranscript(outputPath, payload);
}
