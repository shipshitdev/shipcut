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
import { runCommand } from './command';
import { writeSrt } from './subtitles';

function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}

async function probeDuration(
  filePath: string,
  diagnostics?: ShipcutDiagnosticsSink,
): Promise<number> {
  const { stdout } = await runCommand('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'default=noprint_wrappers=1:nokey=1',
    filePath,
  ], undefined, diagnostics);

  return Number(stdout.trim());
}

function escapeFilterPath(filePath: string): string {
  return filePath.replace(/\\/g, '\\\\').replace(/:/g, '\\:').replace(/'/g, "\\'");
}

async function renderSegment(
  sourceVideoPath: string,
  outputPath: string,
  startSec: number,
  endSec: number,
  diagnostics?: ShipcutDiagnosticsSink,
): Promise<void> {
  await runCommand('ffmpeg', [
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
  ], undefined, diagnostics);
}

export async function renderLongform(
  sourceVideoPath: string,
  plan: LongformEditPlan,
  workspaceDir: string,
  diagnostics?: ShipcutDiagnosticsSink,
): Promise<RenderArtifact> {
  const outputDir = path.join(workspaceDir, 'renders');
  const tempDir = path.join(outputDir, 'longform-segments');
  ensureDir(tempDir);

  const segmentPaths: string[] = [];

  for (const [index, segment] of plan.segments.entries()) {
    const segmentPath = path.join(tempDir, `${String(index + 1).padStart(2, '0')}-${segment.id}.mp4`);
    await renderSegment(sourceVideoPath, segmentPath, segment.startSec, segment.endSec, diagnostics);
    segmentPaths.push(segmentPath);
  }

  const concatListPath = path.join(tempDir, 'concat.txt');
  fs.writeFileSync(
    concatListPath,
    segmentPaths.map((segmentPath) => `file '${segmentPath.replace(/'/g, "'\\''")}'`).join('\n'),
  );

  const outputPath = path.join(outputDir, 'longform.mp4');
  await runCommand('ffmpeg', [
    '-y',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    concatListPath,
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
  ], undefined, diagnostics);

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

export async function renderShort(
  sourceVideoPath: string,
  plan: ShortEditPlan,
  workspaceDir: string,
  target: PublishTarget,
  diagnostics?: ShipcutDiagnosticsSink,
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
  const subtitleFilter = `subtitles='${escapeFilterPath(captionPath)}':force_style='Fontsize=18,PrimaryColour=&Hffffff,BackColour=&H66000000,BorderStyle=4,MarginV=${subtitleMargin},Alignment=2'`;
  const videoFilter = isXTimeline
    ? `scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,${subtitleFilter}`
    : `scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,${subtitleFilter}`;

  await runCommand('ffmpeg', [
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
  ], undefined, diagnostics);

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
