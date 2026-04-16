#!/usr/bin/env node
import os from 'node:os';
import path from 'node:path';
import { getDatabase } from '@shipcut/db';
import { runShipcutJob } from '@shipcut/pipeline';
import { fetchYoutubeMetadata } from '@shipcut/transcript';
import { Command } from 'commander';

function resolveRepoRoot(): string {
  return path.resolve(import.meta.dirname, '..', '..', '..');
}

function resolveDefaultDataDir(): string {
  const home = os.homedir();

  if (process.platform === 'darwin') {
    return path.join(home, 'Library', 'Application Support', 'ShipCut', 'data');
  }

  if (process.platform === 'win32') {
    return path.join(
      process.env.APPDATA ?? path.join(home, 'AppData', 'Roaming'),
      'ShipCut',
      'data',
    );
  }

  return path.join(process.env.XDG_CONFIG_HOME ?? path.join(home, '.config'), 'ShipCut', 'data');
}

const program = new Command();

function printJobResult(completed: Awaited<ReturnType<typeof runShipcutJob>>): void {
  console.log(
    JSON.stringify(
      {
        jobId: completed.id,
        stage: completed.stage,
        title: completed.title,
        workspaceDir: completed.workspaceDir,
        renders: completed.renders.map((render) => ({
          kind: render.kind,
          target: render.target,
          outputPath: render.outputPath,
        })),
        publishArtifacts: completed.publishArtifacts,
        error: completed.error ?? null,
      },
      null,
      2,
    ),
  );
}

function applySettingsOverrides(
  store: ReturnType<typeof getDatabase>,
  options: {
    longformSec?: string;
    browserAssist?: boolean;
  },
): void {
  const patch: Record<string, unknown> = {};

  if (options.longformSec) {
    patch.longformTargetSec = Math.max(120, Number(options.longformSec) || 300);
  }

  if (options.browserAssist === false) {
    patch.enablePublishBrowserAssist = false;
  }

  if (Object.keys(patch).length > 0) {
    store.updateSettings(patch);
  }
}

program.name('shipcut').description('Desktop-first AI video repurposing pipeline').version('0.0.1');

program
  .command('process')
  .description('Process a YouTube URL or a local MP4 into long-form and shorts outputs')
  .option('--youtube-url <url>', 'YouTube URL to ingest')
  .option('--file <path>', 'Local file path to ingest')
  .option('--data-dir <path>', 'Override the local data directory')
  .option('--longform-sec <seconds>', 'Override the long-form target length for this run')
  .option('--no-browser-assist', 'Do not open publish targets after the run')
  .action(async (options) => {
    const repoRoot = resolveRepoRoot();
    const dataDir = options.dataDir ? path.resolve(options.dataDir) : resolveDefaultDataDir();
    const store = getDatabase(dataDir);
    applySettingsOverrides(store, options);

    const source =
      options.youtubeUrl != null
        ? { type: 'youtube' as const, url: options.youtubeUrl }
        : options.file != null
          ? { type: 'file' as const, filePath: path.resolve(options.file) }
          : null;

    if (!source) {
      throw new Error('Provide either --youtube-url or --file');
    }

    const metadata = source.type === 'youtube' ? await fetchYoutubeMetadata(source.url) : undefined;
    const job = store.createJob(source, metadata);
    const completed = await runShipcutJob(store, job.id, repoRoot);
    printJobResult(completed);
  });

program
  .command('retry')
  .description('Retry an existing local job by id')
  .requiredOption('--job-id <id>', 'Existing job id to rerun')
  .option('--data-dir <path>', 'Override the local data directory')
  .option('--longform-sec <seconds>', 'Override the long-form target length for this run')
  .option('--no-browser-assist', 'Do not open publish targets after the run')
  .action(async (options) => {
    const repoRoot = resolveRepoRoot();
    const dataDir = options.dataDir ? path.resolve(options.dataDir) : resolveDefaultDataDir();
    const store = getDatabase(dataDir);
    applySettingsOverrides(store, options);

    const job = store.getJob(options.jobId);
    if (!job) {
      throw new Error(`Job not found: ${options.jobId}`);
    }

    const completed = await runShipcutJob(store, job.id, repoRoot);
    printJobResult(completed);
  });

program
  .command('list')
  .description('List known local jobs')
  .option('--data-dir <path>', 'Override the local data directory')
  .action((options) => {
    const dataDir = options.dataDir ? path.resolve(options.dataDir) : resolveDefaultDataDir();
    const store = getDatabase(dataDir);

    console.log(
      JSON.stringify(
        store.listJobs().map((job) => ({
          id: job.id,
          stage: job.stage,
          title: job.title,
          updatedAt: job.updatedAt,
        })),
        null,
        2,
      ),
    );
  });

program.parseAsync(process.argv);
