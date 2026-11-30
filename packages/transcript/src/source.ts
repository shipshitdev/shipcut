import fs from 'node:fs';
import path from 'node:path';
import type { ShipcutDiagnosticsSink } from '@shipcut/shared';
import { runCommand } from './command';

export type PreparedSource = {
  title: string;
  sourceVideoPath: string;
};

export type YoutubeMetadata = {
  title: string | null;
  description: string | null;
  thumbnailUrl: string | null;
  videoId: string | null;
};

const CACHED_SOURCE_EXTENSIONS = new Set([
  '.mp4',
  '.mov',
  '.mkv',
  '.m4v',
  '.webm',
  '.mp3',
  '.wav',
  '.m4a',
]);

function extractYoutubeVideoId(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');

    if (host === 'youtu.be') {
      return parsed.pathname.split('/').filter(Boolean)[0] ?? null;
    }

    if (host === 'youtube.com' || host.endsWith('.youtube.com')) {
      const queryId = parsed.searchParams.get('v');
      if (queryId) return queryId;

      const segments = parsed.pathname.split('/').filter(Boolean);
      if (segments[0] === 'shorts' || segments[0] === 'embed' || segments[0] === 'live') {
        return segments[1] ?? null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

function parsePrintedLines(stdout: string): string[] {
  return stdout
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export function findCachedSourceMediaPath(workspaceDir: string): string | null {
  if (!fs.existsSync(workspaceDir)) return null;

  const cached = fs
    .readdirSync(workspaceDir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((entry) => {
      if (!entry.startsWith('source.')) return false;
      if (entry.endsWith('.part')) return false;
      return CACHED_SOURCE_EXTENSIONS.has(path.extname(entry).toLowerCase());
    })
    .sort()
    .at(0);

  return cached ? path.join(workspaceDir, cached) : null;
}

export async function fetchYoutubeMetadata(
  url: string,
  diagnostics?: ShipcutDiagnosticsSink,
): Promise<YoutubeMetadata> {
  const fallbackVideoId = extractYoutubeVideoId(url);

  try {
    const { stdout } = await runCommand(
      'yt-dlp',
      ['--dump-single-json', '--no-playlist', '--skip-download', url],
      process.cwd(),
      diagnostics,
    );
    const parsed = JSON.parse(stdout.trim()) as {
      id?: string;
      display_id?: string;
      title?: string;
      fulltitle?: string;
      description?: string | null;
      thumbnail?: string | null;
    };

    return {
      title: parsed.fulltitle?.trim() || parsed.title?.trim() || null,
      description: parsed.description?.trim() || null,
      thumbnailUrl: parsed.thumbnail?.trim() || null,
      videoId: parsed.display_id?.trim() || parsed.id?.trim() || fallbackVideoId,
    };
  } catch {
    return {
      title: null,
      description: null,
      thumbnailUrl: null,
      videoId: fallbackVideoId,
    };
  }
}

export async function prepareSourceMedia(
  input: { type: 'youtube'; url: string } | { type: 'file'; filePath: string },
  workspaceDir: string,
  diagnostics?: ShipcutDiagnosticsSink,
): Promise<PreparedSource> {
  if (input.type === 'file') {
    return {
      title: path.basename(input.filePath, path.extname(input.filePath)),
      sourceVideoPath: path.resolve(input.filePath),
    };
  }

  const cachedSourceVideoPath = findCachedSourceMediaPath(workspaceDir);
  if (cachedSourceVideoPath) {
    return {
      title: path.basename(cachedSourceVideoPath, path.extname(cachedSourceVideoPath)),
      sourceVideoPath: cachedSourceVideoPath,
    };
  }

  const basename = 'source';
  const { stdout } = await runCommand(
    'yt-dlp',
    [
      '--no-playlist',
      '--print',
      'title',
      '--print',
      'after_move:filepath',
      '--output',
      path.join(workspaceDir, `${basename}.%(ext)s`),
      '--format',
      'bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/b',
      '--merge-output-format',
      'mp4',
      input.url,
    ],
    workspaceDir,
    diagnostics,
  );

  const lines = parsePrintedLines(stdout);
  const sourceVideoPath = lines.at(-1);

  if (!sourceVideoPath) {
    throw new Error('yt-dlp completed without returning the downloaded filepath');
  }

  return {
    title: lines[0] ?? 'YouTube source',
    sourceVideoPath,
  };
}

export async function fetchYoutubeVtt(
  url: string,
  workspaceDir: string,
  diagnostics?: ShipcutDiagnosticsSink,
): Promise<string | null> {
  const basename = 'captions';

  try {
    await runCommand(
      'yt-dlp',
      [
        '--skip-download',
        '--write-subs',
        '--write-auto-subs',
        '--sub-langs',
        'en.*,en',
        '--convert-subs',
        'vtt',
        '--output',
        path.join(workspaceDir, `${basename}.%(ext)s`),
        url,
      ],
      workspaceDir,
      diagnostics,
    );
  } catch {
    return null;
  }

  const subtitlePath = fs
    .readdirSync(workspaceDir)
    .filter((entry) => entry.startsWith(`${basename}.`) && entry.endsWith('.vtt'))
    .sort()
    .at(0);

  if (!subtitlePath) return null;
  return path.join(workspaceDir, subtitlePath);
}
