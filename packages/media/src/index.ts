import fs from 'node:fs';
import path from 'node:path';
import {
  FFMPEG_AUDIO_FILTER,
  type LongformEditPlan,
  PublishTarget,
  type RenderArtifact,
  type ShipcutDiagnosticsSink,
  type ShortEditPlan,
} from '@shipcut/shared';
import {
  buildCaptionOverlayCards,
  buildCaptionOverlayFilter,
  type CaptionOverlayCard,
} from './caption-overlays';
import { runCommand } from './command';
import { writeSrt } from './subtitles';

export type RenderRunOptions = {
  signal?: AbortSignal;
  onSpawn?: (pid: number) => void;
};

const FFMPEG_THREAD_COUNT = '2';

function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}

const FONT_CANDIDATES = [
  '/System/Library/Fonts/Supplemental/Verdana Bold.ttf',
  '/System/Library/Fonts/SFCompact.ttf',
  '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
];

let ffmpegFilterSupportPromise: Promise<Set<string>> | null = null;
let magickAvailablePromise: Promise<boolean> | null = null;

async function probeDuration(
  filePath: string,
  diagnostics?: ShipcutDiagnosticsSink,
): Promise<number> {
  const { stdout } = await runCommand(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      filePath,
    ],
    undefined,
    diagnostics,
  );

  return Number(stdout.trim());
}

function escapeFilterPath(filePath: string): string {
  return filePath.replace(/\\/g, '\\\\').replace(/:/g, '\\:').replace(/'/g, "\\'");
}

function escapeSubtitleStyle(style: string): string {
  return style
    .replace(/\\/g, '\\\\')
    .replace(/:/g, '\\:')
    .replace(/,/g, '\\,')
    .replace(/'/g, "\\'");
}

export function buildSubtitleFilter(captionPath: string, subtitleMargin: number): string {
  const subtitleStyle = escapeSubtitleStyle(
    `Fontsize=18,PrimaryColour=&Hffffff,BackColour=&H66000000,BorderStyle=4,MarginV=${subtitleMargin},Alignment=2`,
  );
  return `subtitles=filename='${escapeFilterPath(captionPath)}':force_style='${subtitleStyle}'`;
}

async function ffmpegSupportedFilters(diagnostics?: ShipcutDiagnosticsSink): Promise<Set<string>> {
  if (!ffmpegFilterSupportPromise) {
    ffmpegFilterSupportPromise = runCommand('ffmpeg', ['-filters'], undefined, diagnostics).then(
      ({ stdout, stderr }) => parseFfmpegFilterList(`${stdout}\n${stderr}`),
    );
  }

  return ffmpegFilterSupportPromise;
}

export function parseFfmpegFilterList(output: string): Set<string> {
  const supported = new Set<string>();

  for (const line of output.split('\n')) {
    const match = line.match(/^\s*[TSC.]+\s+([a-z0-9_]+)\s+\S+->\S+/i);
    if (match?.[1]) {
      supported.add(match[1]);
    }
  }

  return supported;
}

async function ffmpegSupportsFilter(
  filterName: string,
  diagnostics?: ShipcutDiagnosticsSink,
): Promise<boolean> {
  const supported = await ffmpegSupportedFilters(diagnostics);
  return supported.has(filterName);
}

async function magickAvailable(diagnostics?: ShipcutDiagnosticsSink): Promise<boolean> {
  if (!magickAvailablePromise) {
    magickAvailablePromise = runCommand('magick', ['-version'], undefined, diagnostics)
      .then(() => true)
      .catch(() => false);
  }

  return magickAvailablePromise;
}

function resolveCaptionFont(): string | undefined {
  return FONT_CANDIDATES.find((candidate) => fs.existsSync(candidate));
}

async function writeCaptionCard(
  card: CaptionOverlayCard,
  target: PublishTarget,
  diagnostics?: ShipcutDiagnosticsSink,
): Promise<void> {
  const isXTimeline = target === PublishTarget.XTimeline;
  const fontFile = resolveCaptionFont();
  const canvasWidth = isXTimeline ? 1560 : 980;
  const canvasHeight = isXTimeline ? 170 : 320;
  const textWidth = isXTimeline ? 1360 : 860;
  const textHeight = isXTimeline ? 110 : 220;
  const pointSize = isXTimeline ? 36 : 48;
  const radius = isXTimeline ? 28 : 36;

  const args = [
    '-size',
    `${canvasWidth}x${canvasHeight}`,
    'xc:none',
    '-fill',
    'rgba(0,0,0,0.55)',
    '-draw',
    `roundrectangle 0,0 ${canvasWidth - 1},${canvasHeight - 1} ${radius},${radius}`,
    '(',
    '-size',
    `${textWidth}x${textHeight}`,
    '-background',
    'none',
    '-fill',
    'white',
  ];

  if (fontFile) {
    args.push('-font', fontFile);
  }

  args.push(
    '-gravity',
    'center',
    '-pointsize',
    String(pointSize),
    `caption:${card.text}`,
    ')',
    '-gravity',
    'center',
    '-compose',
    'over',
    '-composite',
    `PNG32:${card.imagePath}`,
  );

  await runCommand('magick', args, undefined, diagnostics);
}

async function renderSegment(
  sourceVideoPath: string,
  outputPath: string,
  startSec: number,
  endSec: number,
  diagnostics?: ShipcutDiagnosticsSink,
  options?: RenderRunOptions,
): Promise<void> {
  await runCommand(
    'ffmpeg',
    [
      '-y',
      '-ss',
      String(startSec),
      '-to',
      String(endSec),
      '-i',
      sourceVideoPath,
      '-vf',
      'scale=1920:-2',
      '-af',
      FFMPEG_AUDIO_FILTER,
      '-threads',
      FFMPEG_THREAD_COUNT,
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '21',
      '-c:a',
      'aac',
      '-movflags',
      '+faststart',
      outputPath,
    ],
    undefined,
    diagnostics,
    options,
  );
}

export async function renderLongform(
  sourceVideoPath: string,
  plan: LongformEditPlan,
  workspaceDir: string,
  diagnostics?: ShipcutDiagnosticsSink,
  options: RenderRunOptions = {},
): Promise<RenderArtifact> {
  const outputDir = path.join(workspaceDir, 'renders');
  const tempDir = path.join(outputDir, 'longform-segments');
  ensureDir(tempDir);

  const segmentPaths: string[] = [];

  for (const [index, segment] of plan.segments.entries()) {
    const segmentPath = path.join(
      tempDir,
      `${String(index + 1).padStart(2, '0')}-${segment.id}.mp4`,
    );
    await renderSegment(
      sourceVideoPath,
      segmentPath,
      segment.startSec,
      segment.endSec,
      diagnostics,
      options,
    );
    segmentPaths.push(segmentPath);
  }

  const concatListPath = path.join(tempDir, 'concat.txt');
  fs.writeFileSync(
    concatListPath,
    segmentPaths.map((segmentPath) => `file '${segmentPath.replace(/'/g, "'\\''")}'`).join('\n'),
  );

  const outputPath = path.join(outputDir, 'longform.mp4');
  await runCommand(
    'ffmpeg',
    [
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      concatListPath,
      '-threads',
      FFMPEG_THREAD_COUNT,
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '21',
      '-c:a',
      'aac',
      '-movflags',
      '+faststart',
      outputPath,
    ],
    undefined,
    diagnostics,
    options,
  );

  return {
    id: 'longform',
    kind: 'longform',
    target: PublishTarget.YouTubeLong,
    outputPath,
    durationSec: await probeDuration(outputPath, diagnostics),
    title: plan.title,
    description: plan.description,
  };
}

async function renderShortWithOverlayCaptions(
  sourceVideoPath: string,
  plan: ShortEditPlan,
  workspaceDir: string,
  target: PublishTarget,
  diagnostics?: ShipcutDiagnosticsSink,
  options: RenderRunOptions = {},
): Promise<RenderArtifact> {
  const outputDir = path.join(workspaceDir, 'renders');
  ensureDir(outputDir);

  const captionPath = writeSrt(
    plan.captions,
    path.join(outputDir, `${plan.id}.srt`),
    plan.startSec,
  );
  const outputPath = path.join(outputDir, `${plan.id}-${target}.mp4`);
  const isXTimeline = target === PublishTarget.XTimeline;
  const subtitleMargin = isXTimeline ? 72 : 120;
  const baseVideoFilter = isXTimeline
    ? 'scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080'
    : 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920';
  const cards = buildCaptionOverlayCards(plan.captions, outputDir, plan.id, plan.startSec);

  for (const card of cards) {
    await writeCaptionCard(card, target, diagnostics);
  }

  const { filterComplex, outputLabel } = buildCaptionOverlayFilter(
    cards,
    subtitleMargin,
    baseVideoFilter,
  );

  const args = [
    '-y',
    '-ss',
    String(plan.startSec),
    '-to',
    String(plan.endSec),
    '-i',
    sourceVideoPath,
  ];

  for (const card of cards) {
    args.push('-loop', '1', '-i', card.imagePath);
  }

  args.push(
    '-filter_complex',
    filterComplex,
    '-filter_complex_threads',
    '1',
    '-map',
    outputLabel,
    '-map',
    '0:a',
    '-shortest',
    '-af',
    FFMPEG_AUDIO_FILTER,
    '-threads',
    FFMPEG_THREAD_COUNT,
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '21',
    '-c:a',
    'aac',
    '-movflags',
    '+faststart',
    outputPath,
  );

  await runCommand('ffmpeg', args, undefined, diagnostics, options);

  return {
    id: plan.id,
    kind: 'short',
    target,
    outputPath,
    durationSec: await probeDuration(outputPath, diagnostics),
    title: plan.title,
    description: plan.summary,
    captionPath,
    thumbnailText: plan.title,
  };
}

export async function renderShort(
  sourceVideoPath: string,
  plan: ShortEditPlan,
  workspaceDir: string,
  target: PublishTarget,
  diagnostics?: ShipcutDiagnosticsSink,
  options: RenderRunOptions = {},
): Promise<RenderArtifact> {
  const hasSubtitleFilter = await ffmpegSupportsFilter('subtitles', diagnostics);
  if (!hasSubtitleFilter) {
    const hasMagick = await magickAvailable(diagnostics);
    if (!hasMagick) {
      throw new Error(
        'Short caption rendering requires either ffmpeg subtitles support or ImageMagick (`magick`) for overlay fallback.',
      );
    }
    return renderShortWithOverlayCaptions(
      sourceVideoPath,
      plan,
      workspaceDir,
      target,
      diagnostics,
      options,
    );
  }

  const outputDir = path.join(workspaceDir, 'renders');
  ensureDir(outputDir);

  const captionPath = writeSrt(
    plan.captions,
    path.join(outputDir, `${plan.id}.srt`),
    plan.startSec,
  );
  const outputPath = path.join(outputDir, `${plan.id}-${target}.mp4`);
  const isXTimeline = target === PublishTarget.XTimeline;
  const subtitleMargin = isXTimeline ? 72 : 120;
  const subtitleFilter = buildSubtitleFilter(captionPath, subtitleMargin);
  const videoFilter = isXTimeline
    ? `scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,${subtitleFilter}`
    : `scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,${subtitleFilter}`;

  await runCommand(
    'ffmpeg',
    [
      '-y',
      '-ss',
      String(plan.startSec),
      '-to',
      String(plan.endSec),
      '-i',
      sourceVideoPath,
      '-vf',
      videoFilter,
      '-af',
      FFMPEG_AUDIO_FILTER,
      '-threads',
      FFMPEG_THREAD_COUNT,
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '21',
      '-c:a',
      'aac',
      '-movflags',
      '+faststart',
      outputPath,
    ],
    undefined,
    diagnostics,
    options,
  );

  return {
    id: plan.id,
    kind: 'short',
    target,
    outputPath,
    durationSec: await probeDuration(outputPath, diagnostics),
    title: plan.title,
    description: plan.summary,
    captionPath,
    thumbnailText: plan.title,
  };
}
