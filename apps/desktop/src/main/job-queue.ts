import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { JobStore } from '@shipcut/db';
import { renderLongform, renderShort } from '@shipcut/media';
import { buildPublishArtifacts } from '@shipcut/publish';
import {
  diagnosticErrorPayload,
  emitDiagnostic,
  formatSeconds,
  type JobActivityEntry,
  type JobActivityKind,
  type JobTaskResource,
  nowIso,
  PUBLISH_TARGET_INTEGRATION_KEYS,
  PublishTarget,
  type ShipcutDiagnosticsSink,
  type ShipcutJob,
  type ShipcutJobTask,
} from '@shipcut/shared';
import { buildNarrativePlan } from '@shipcut/story';
import { resolveTranscript } from '@shipcut/transcript';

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

const RESOURCE_LIMITS: Record<JobTaskResource, number> = {
  transcript: 1,
  analysis: 1,
  render: 1,
  publish: 1,
};

type RunningTask = {
  task: ShipcutJobTask;
  controller: AbortController;
};

function formatElapsedMs(elapsedMs: number): string {
  if (elapsedMs < 1000) return `${elapsedMs}ms`;
  if (elapsedMs < 10_000) return `${(elapsedMs / 1000).toFixed(1)}s`;
  return formatSeconds(Math.round(elapsedMs / 1000));
}

function appendActivity(
  job: ShipcutJob,
  kind: JobActivityKind,
  title: string,
  detail?: string,
): ShipcutJob {
  const entry: JobActivityEntry = {
    id: crypto.randomUUID(),
    kind,
    title,
    detail,
    createdAt: nowIso(),
  };

  return {
    ...job,
    activity: [...job.activity, entry],
  };
}

function createTask(
  jobId: string,
  kind: ShipcutJobTask['kind'],
  resource: ShipcutJobTask['resource'],
  title: string,
  position: number,
  payload: Record<string, unknown> = {},
): ShipcutJobTask {
  const timestamp = nowIso();
  return {
    id: crypto.randomUUID(),
    jobId,
    kind,
    status: 'queued',
    resource,
    title,
    position,
    payload,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function createTranscriptSeedTask(jobId: string): ShipcutJobTask[] {
  return [createTask(jobId, 'transcript', 'transcript', 'Resolve transcript', 0)];
}

function buildShortTargetList(job: ShipcutJob, store: JobStore): PublishTarget[] {
  const settings = store.getSettings();
  const configuredShortTargets =
    settings.defaultShortTargets.length > 0
      ? [...new Set(settings.defaultShortTargets)]
      : [PublishTarget.YouTubeShort, PublishTarget.InstagramReel, PublishTarget.TikTok];

  return configuredShortTargets.filter(
    (target) => settings.publishIntegrations[PUBLISH_TARGET_INTEGRATION_KEYS[target]]?.enabled,
  );
}

async function runTimedStep<T>(
  diagnostics: ShipcutDiagnosticsSink | undefined,
  type: string,
  payload: Record<string, unknown>,
  run: () => Promise<T> | T,
): Promise<{ result: T; elapsedMs: number }> {
  const startedAt = Date.now();
  emitDiagnostic(diagnostics, {
    type: `${type}.started`,
    level: 'info',
    payload,
  });

  try {
    const result = await run();
    const elapsedMs = Date.now() - startedAt;
    emitDiagnostic(diagnostics, {
      type: `${type}.completed`,
      level: 'info',
      payload: {
        ...payload,
        elapsedMs,
      },
    });
    return { result, elapsedMs };
  } catch (error) {
    emitDiagnostic(diagnostics, {
      type: `${type}.failed`,
      level: 'error',
      payload: {
        ...payload,
        elapsedMs: Date.now() - startedAt,
        ...diagnosticErrorPayload(error),
      },
    });
    throw error;
  }
}

function taskDiagnostics(
  task: ShipcutJobTask,
  diagnostics: ShipcutDiagnosticsSink | undefined,
): ShipcutDiagnosticsSink | undefined {
  if (!diagnostics) return undefined;

  return (event) =>
    diagnostics({
      ...event,
      payload: {
        jobId: task.jobId,
        taskId: task.id,
        taskKind: task.kind,
        ...(event.payload ?? {}),
      },
    });
}

function killPid(pid: number): void {
  try {
    process.kill(pid, 'SIGTERM');
  } catch {}
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findStaleShipcutWorkerPids(repoRoot: string): number[] {
  try {
    const processTable = execFileSync('ps', ['-Ao', 'pid=,command='], {
      encoding: 'utf8',
    });
    const repoTmpPattern = escapeRegExp(path.join(repoRoot, 'tmp'));
    const shipcutWorkspacePattern = String.raw`(?:/Users/[^/]+/Library/Application Support/ShipCut|/tmp/shipcut-[^/\s]+|${repoTmpPattern})`;
    const workerPattern = new RegExp(
      String.raw`^\s*(\d+)\s+.*(?:ffmpeg|transcribe_local\.py).*${shipcutWorkspacePattern}`,
      'i',
    );

    return processTable
      .split('\n')
      .map((line) => line.match(workerPattern))
      .filter((match): match is RegExpMatchArray => match !== null)
      .map((match) => Number.parseInt(match[1] ?? '', 10))
      .filter((pid) => Number.isInteger(pid) && pid > 0 && pid !== process.pid);
  } catch {
    return [];
  }
}

export class DesktopJobQueue {
  private readonly runningTasks = new Map<string, RunningTask>();
  private scheduled = false;
  private stopped = false;

  constructor(
    private readonly store: JobStore,
    private readonly repoRoot: string,
    private readonly diagnostics?: ShipcutDiagnosticsSink,
  ) {}

  start(): void {
    const interrupted = this.store.listRunningTasks();
    const pidsToKill = new Set<number>();
    for (const task of interrupted) {
      if (typeof task.processPid === 'number') {
        pidsToKill.add(task.processPid);
      }
    }
    for (const pid of findStaleShipcutWorkerPids(this.repoRoot)) {
      pidsToKill.add(pid);
    }
    for (const pid of pidsToKill) {
      killPid(pid);
    }

    this.store.repairInterruptedJobs();
    this.schedulePump();
  }

  stop(): void {
    this.stopped = true;
    for (const { controller } of this.runningTasks.values()) {
      controller.abort();
    }
  }

  runJob(jobId: string, trigger: 'run' | 'retry'): ShipcutJob {
    const job = this.store.resetJobForQueue(
      jobId,
      trigger === 'retry' ? 'Retry queued in desktop worker' : 'Queued in desktop worker',
    );
    if (!job) {
      throw new Error(`Job not found: ${jobId}`);
    }

    this.store.replaceJobTasks(job.id, createTranscriptSeedTask(job.id));
    this.schedulePump();
    return this.store.getJob(job.id) ?? job;
  }

  pauseJob(jobId: string): ShipcutJob {
    const job = this.store.pauseJob(jobId, 'Paused from the desktop app.');
    if (!job) {
      throw new Error(`Job not found: ${jobId}`);
    }

    for (const running of this.runningTasks.values()) {
      if (running.task.jobId === jobId) {
        running.controller.abort();
      }
    }

    return this.store.getJob(jobId) ?? job;
  }

  resumeJob(jobId: string): ShipcutJob {
    const job = this.store.resumeJob(jobId, 'Resumed from the desktop app.');
    if (!job) {
      throw new Error(`Job not found: ${jobId}`);
    }

    this.schedulePump();
    return this.store.getJob(jobId) ?? job;
  }

  cancelJob(jobId: string): ShipcutJob {
    const job = this.store.requestCancelJob(jobId, 'Canceled from the desktop app.');
    if (!job) {
      throw new Error(`Job not found: ${jobId}`);
    }

    this.store.cancelQueuedTasks(jobId);

    let hadRunningTask = false;
    for (const running of this.runningTasks.values()) {
      if (running.task.jobId === jobId) {
        hadRunningTask = true;
        running.controller.abort();
      }
    }

    if (!hadRunningTask) {
      this.store.finalizeCanceledJob(jobId, 'Canceled before the active task completed.');
    }

    return this.store.getJob(jobId) ?? job;
  }

  private schedulePump(): void {
    if (this.stopped || this.scheduled) return;
    this.scheduled = true;
    setImmediate(() => {
      this.scheduled = false;
      void this.pump();
    });
  }

  private canRun(resource: JobTaskResource): boolean {
    let current = 0;
    for (const { task } of this.runningTasks.values()) {
      if (task.resource === resource) {
        current += 1;
      }
    }
    return current < RESOURCE_LIMITS[resource];
  }

  private async pump(): Promise<void> {
    if (this.stopped) return;

    while (true) {
      const nextTask = this.store.listRunnableTasks().find((task) => this.canRun(task.resource));
      if (!nextTask) {
        break;
      }

      const claimed = this.store.claimTask(nextTask.id);
      if (!claimed) {
        continue;
      }

      const controller = new AbortController();
      this.runningTasks.set(claimed.id, { task: claimed, controller });
      void this.executeTask(claimed, controller).finally(() => {
        this.runningTasks.delete(claimed.id);
        this.schedulePump();
      });
    }
  }

  private async executeTask(task: ShipcutJobTask, controller: AbortController): Promise<void> {
    const diagnostics = taskDiagnostics(task, this.diagnostics);

    try {
      switch (task.kind) {
        case 'transcript':
          await this.handleTranscriptTask(task, controller, diagnostics);
          break;
        case 'analysis':
          await this.handleAnalysisTask(task, diagnostics);
          break;
        case 'render_long':
          await this.handleRenderLongTask(task, controller, diagnostics);
          break;
        case 'render_short':
          await this.handleRenderShortTask(task, controller, diagnostics);
          break;
        case 'publish':
          await this.handlePublishTask(task, diagnostics);
          break;
      }

      this.store.completeTask(task.id);
    } catch (error) {
      const job = this.store.getJob(task.jobId);
      const errorMessage = error instanceof Error ? error.message : String(error);

      if (controller.signal.aborted && job?.queueState === 'paused') {
        this.store.requeueTask(task.id, 'Paused by user');
        return;
      }

      if (controller.signal.aborted && job?.queueState === 'canceling') {
        this.store.cancelTask(task.id, 'Canceled by user');
        if (
          this.store.listRunningTasks().filter((entry) => entry.jobId === task.jobId).length <= 1
        ) {
          this.store.finalizeCanceledJob(task.jobId, 'Canceled while processing queued tasks.');
        }
        return;
      }

      this.store.failTask(task.id, errorMessage);

      if (job) {
        this.store.upsertJob({
          ...appendActivity(job, 'attention', 'Pipeline failed', errorMessage),
          queueState: 'idle',
          stage: 'failed',
          error: errorMessage,
        });
      }
    } finally {
      this.store.updateTaskProcess(task.id, null);
    }
  }

  private async handleTranscriptTask(
    task: ShipcutJobTask,
    controller: AbortController,
    diagnostics?: ShipcutDiagnosticsSink,
  ): Promise<void> {
    const job = this.store.getJob(task.jobId);
    if (!job) {
      throw new Error(`Job not found for transcript task: ${task.jobId}`);
    }

    const started = this.store.upsertJob({
      ...appendActivity(
        job,
        'transcript',
        'Resolving transcript',
        'Checking captions, then local ASR',
      ),
      stage: 'transcript',
      queueState: 'running',
      error: undefined,
    });

    const { result, elapsedMs } = await runTimedStep(
      diagnostics,
      'queue.transcript',
      {
        jobId: task.jobId,
        stage: 'transcript',
      },
      () =>
        resolveTranscript(started.source, this.repoRoot, started.workspaceDir, diagnostics, {
          signal: controller.signal,
          onSpawn: (pid) => this.store.updateTaskProcess(task.id, pid),
        }),
    );

    const { prepared, transcript } = result;
    const resolvedTitle =
      prepared.title.trim() && prepared.title !== 'source' ? prepared.title : started.title;

    this.store.upsertJob({
      ...appendActivity(
        started,
        'transcript',
        'Transcript ready',
        `${transcript.source} · ${transcript.segments.length} segments · ${formatElapsedMs(elapsedMs)}`,
      ),
      title: resolvedTitle,
      transcript,
    });

    this.store.replaceJobTasks(task.jobId, [
      ...this.store.listJobTasks(task.jobId),
      createTask(task.jobId, 'analysis', 'analysis', 'Build narrative plan', 1),
    ]);
  }

  private async handleAnalysisTask(
    task: ShipcutJobTask,
    diagnostics?: ShipcutDiagnosticsSink,
  ): Promise<void> {
    const job = this.store.getJob(task.jobId);
    if (!job?.transcript) {
      throw new Error(`Transcript missing for analysis task: ${task.jobId}`);
    }

    const started = this.store.upsertJob({
      ...appendActivity(job, 'analysis', 'Reading story structure', 'Scoring sections and hooks'),
      stage: 'analysis',
      queueState: 'running',
    });

    const { result: narrative, elapsedMs } = await runTimedStep(
      diagnostics,
      'queue.analysis',
      {
        jobId: task.jobId,
        stage: 'analysis',
        transcriptSegments: started.transcript?.segments.length ?? 0,
      },
      () =>
        buildNarrativePlan(
          started.title,
          started.transcript!,
          this.store.getSettings().longformTargetSec,
          {
            repoRoot: this.repoRoot,
            workspaceDir: started.workspaceDir,
            diagnostics,
          },
        ),
    );

    const updated = this.store.upsertJob({
      ...appendActivity(
        started,
        'analysis',
        'Edit plans generated',
        `${narrative.sections.length} sections · ${narrative.shortsPlans.length} short plans · ${formatElapsedMs(elapsedMs)}`,
      ),
      sections: narrative.sections,
      highlights: narrative.highlights,
      longformPlan: narrative.longformPlan,
      shortsPlans: narrative.shortsPlans,
    });

    const shortTargets = buildShortTargetList(updated, this.store);
    const followupTasks: ShipcutJobTask[] = [
      createTask(task.jobId, 'render_long', 'render', 'Render long-form cut', 10),
      ...updated.shortsPlans.flatMap((plan, planIndex) =>
        shortTargets.map((target, targetIndex) =>
          createTask(
            task.jobId,
            'render_short',
            'render',
            `Render short: ${plan.title} (${target})`,
            20 + planIndex * 10 + targetIndex,
            {
              planId: plan.id,
              target,
            },
          ),
        ),
      ),
    ];

    this.store.replaceJobTasks(task.jobId, [
      ...this.store.listJobTasks(task.jobId).filter((entry) => entry.status !== 'failed'),
      ...followupTasks,
    ]);
  }

  private async handleRenderLongTask(
    task: ShipcutJobTask,
    controller: AbortController,
    diagnostics?: ShipcutDiagnosticsSink,
  ): Promise<void> {
    const job = this.store.getJob(task.jobId);
    if (!job?.longformPlan) {
      throw new Error(`Long-form plan missing for render task: ${task.jobId}`);
    }

    const started = this.store.upsertJob({
      ...appendActivity(job, 'render', 'Rendering long-form', 'Building stitched 16:9 output'),
      stage: 'render_long',
      queueState: 'running',
    });

    const { result: longform, elapsedMs } = await runTimedStep(
      diagnostics,
      'queue.render_long',
      {
        jobId: task.jobId,
        stage: 'render_long',
      },
      () =>
        renderLongform(
          started.workspaceDir ? this.resolveSourcePath(started) : '',
          started.longformPlan!,
          started.workspaceDir,
          diagnostics,
          {
            signal: controller.signal,
            onSpawn: (pid) => this.store.updateTaskProcess(task.id, pid),
          },
        ),
    );

    this.store.upsertJob({
      ...appendActivity(
        started,
        'render',
        'Long-form rendered',
        `${path.basename(longform.outputPath)} · ${formatElapsedMs(elapsedMs)}`,
      ),
      renders: [longform, ...started.renders.filter((render) => render.kind !== 'longform')],
    });

    const remainingRenderTasks = this.store
      .listJobTasks(task.jobId)
      .filter(
        (entry) =>
          entry.id !== task.id &&
          entry.resource === 'render' &&
          !['completed', 'canceled'].includes(entry.status),
      );

    const hasPublishTask = this.store
      .listJobTasks(task.jobId)
      .some((entry) => entry.kind === 'publish');
    if (remainingRenderTasks.length === 0 && !hasPublishTask) {
      this.store.replaceJobTasks(task.jobId, [
        ...this.store.listJobTasks(task.jobId),
        createTask(task.jobId, 'publish', 'publish', 'Build publish bundles', 999),
      ]);
    }
  }

  private async handleRenderShortTask(
    task: ShipcutJobTask,
    controller: AbortController,
    diagnostics?: ShipcutDiagnosticsSink,
  ): Promise<void> {
    const job = this.store.getJob(task.jobId);
    if (!job) {
      throw new Error(`Job not found for short render task: ${task.jobId}`);
    }

    const planId = String(task.payload.planId ?? '');
    const target = String(task.payload.target ?? '') as PublishTarget;
    const plan = job.shortsPlans.find((entry) => entry.id === planId);
    if (!plan) {
      throw new Error(`Short plan ${planId} not found for job ${task.jobId}`);
    }

    const started = this.store.upsertJob({
      ...appendActivity(job, 'render', `Rendering short`, `${plan.title} · ${target}`),
      stage: 'render_shorts',
      queueState: 'running',
    });

    const { result: render, elapsedMs } = await runTimedStep(
      diagnostics,
      'queue.render_short',
      {
        jobId: task.jobId,
        stage: 'render_shorts',
        target,
        planId,
      },
      () =>
        renderShort(
          this.resolveSourcePath(started),
          plan,
          started.workspaceDir,
          target,
          diagnostics,
          {
            signal: controller.signal,
            onSpawn: (pid) => this.store.updateTaskProcess(task.id, pid),
          },
        ),
    );

    const nextRenders = [
      ...started.renders.filter(
        (entry) =>
          !(
            entry.kind === 'short' &&
            entry.target === render.target &&
            entry.outputPath === render.outputPath
          ),
      ),
      render,
    ];

    this.store.upsertJob({
      ...appendActivity(
        started,
        'render',
        'Short rendered',
        `${path.basename(render.outputPath)} · ${formatElapsedMs(elapsedMs)}`,
      ),
      renders: nextRenders,
    });

    const incompleteRenderTasks = this.store
      .listJobTasks(task.jobId)
      .filter(
        (entry) =>
          entry.id !== task.id &&
          entry.resource === 'render' &&
          !['completed', 'canceled'].includes(entry.status),
      );

    const hasPublishTask = this.store
      .listJobTasks(task.jobId)
      .some((entry) => entry.kind === 'publish');
    if (incompleteRenderTasks.length === 0 && !hasPublishTask) {
      this.store.replaceJobTasks(task.jobId, [
        ...this.store.listJobTasks(task.jobId),
        createTask(task.jobId, 'publish', 'publish', 'Build publish bundles', 999),
      ]);
    }
  }

  private async handlePublishTask(
    task: ShipcutJobTask,
    diagnostics?: ShipcutDiagnosticsSink,
  ): Promise<void> {
    const job = this.store.getJob(task.jobId);
    if (!job) {
      throw new Error(`Job not found for publish task: ${task.jobId}`);
    }

    const started = this.store.upsertJob({
      ...appendActivity(
        job,
        'publish',
        'Preparing publish bundles',
        'Writing per-platform metadata',
      ),
      stage: 'publish',
      queueState: 'running',
    });

    const { result: publishArtifacts, elapsedMs } = await runTimedStep(
      diagnostics,
      'queue.publish',
      {
        jobId: task.jobId,
        stage: 'publish',
        renderCount: started.renders.length,
      },
      () =>
        buildPublishArtifacts(
          started.renders,
          started.workspaceDir,
          this.store.getSettings().publishIntegrations,
          diagnostics,
        ),
    );

    this.store.upsertJob({
      ...appendActivity(
        started,
        'publish',
        'Publish bundles ready',
        `${publishArtifacts.length} bundles · ${formatElapsedMs(elapsedMs)}`,
      ),
      publishArtifacts,
      stage: 'completed',
      queueState: 'idle',
    });
  }

  private resolveSourcePath(job: ShipcutJob): string {
    const fromJob =
      job.source.type === 'file' ? job.source.filePath : path.join(job.workspaceDir, 'source.mp4');
    if (fs.existsSync(fromJob)) return fromJob;

    const cachedSource = fs
      .readdirSync(job.workspaceDir, { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .filter(
        (entry) => entry.startsWith('source.') && CACHED_SOURCE_EXTENSIONS.has(path.extname(entry)),
      )
      .sort()
      .at(0);
    if (cachedSource) {
      return path.join(job.workspaceDir, cachedSource);
    }

    const fallback = path.join(job.workspaceDir, 'source.mp4');
    return fallback;
  }
}
