import path from 'node:path';
import type { JobStore } from '@shipcut/db';
import { renderLongform, renderShort } from '@shipcut/media';
import { buildPublishArtifacts, launchPublishAssist } from '@shipcut/publish';
import {
  diagnosticErrorPayload,
  emitDiagnostic,
  formatSeconds,
  type JobActivityEntry,
  type JobActivityKind,
  nowIso,
  PUBLISH_TARGET_INTEGRATION_KEYS,
  PublishTarget,
  type ShipcutDiagnosticsSink,
  type ShipcutJob,
} from '@shipcut/shared';
import { buildNarrativePlan } from '@shipcut/story';
import { resolveTranscript } from '@shipcut/transcript';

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

function formatElapsedMs(elapsedMs: number): string {
  if (elapsedMs < 1000) return `${elapsedMs}ms`;
  if (elapsedMs < 10_000) return `${(elapsedMs / 1000).toFixed(1)}s`;
  return formatSeconds(Math.round(elapsedMs / 1000));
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

export type RunShipcutJobOptions = {
  diagnostics?: ShipcutDiagnosticsSink;
};

export async function runShipcutJob(
  store: JobStore,
  jobId: string,
  repoRoot: string,
  options: RunShipcutJobOptions = {},
): Promise<ShipcutJob> {
  const { diagnostics } = options;
  const existing = store.getJob(jobId);
  if (!existing) {
    throw new Error(`Job ${jobId} not found`);
  }
  const pipelineStartedAt = Date.now();

  const resetJob: ShipcutJob = {
    ...existing,
    transcript: undefined,
    sections: [],
    highlights: [],
    longformPlan: undefined,
    shortsPlans: [],
    renders: [],
    publishArtifacts: [],
  };

  let job = store.upsertJob({
    ...appendActivity(resetJob, 'system', 'Pipeline started', 'Job moved into ingest'),
    stage: 'ingest',
    error: undefined,
  });

  try {
    const settings = store.getSettings();
    emitDiagnostic(diagnostics, {
      type: 'pipeline.started',
      level: 'info',
      payload: {
        jobId,
        sourceType: job.source.type,
        workspaceDir: job.workspaceDir,
      },
    });

    job = store.upsertJob({
      ...appendActivity(
        job,
        'transcript',
        'Resolving transcript',
        'Checking captions, then local ASR',
      ),
      stage: 'transcript',
    });

    const { result: transcriptResult, elapsedMs: transcriptElapsedMs } = await runTimedStep(
      diagnostics,
      'pipeline.transcript',
      {
        jobId,
        sourceType: job.source.type,
        stage: 'transcript',
      },
      () => resolveTranscript(job.source, repoRoot, job.workspaceDir, diagnostics),
    );
    const { prepared, transcript } = transcriptResult;
    const resolvedTitle =
      prepared.title.trim() && prepared.title !== 'source' ? prepared.title : job.title;
    job = store.upsertJob({
      ...appendActivity(
        job,
        'transcript',
        'Transcript ready',
        `${transcript.source} · ${transcript.segments.length} segments · ${formatElapsedMs(transcriptElapsedMs)}`,
      ),
      title: resolvedTitle,
      transcript,
    });

    job = store.upsertJob({
      ...appendActivity(job, 'analysis', 'Reading story structure', 'Scoring sections and hooks'),
      stage: 'analysis',
    });

    const { result: narrative, elapsedMs: analysisElapsedMs } = await runTimedStep(
      diagnostics,
      'pipeline.analysis',
      {
        jobId,
        stage: 'analysis',
        transcriptSegments: transcript.segments.length,
        targetLongformSec: settings.longformTargetSec,
      },
      () =>
        buildNarrativePlan(job.title, transcript, settings.longformTargetSec, {
          repoRoot,
          workspaceDir: job.workspaceDir,
          diagnostics,
        }),
    );
    job = store.upsertJob({
      ...appendActivity(
        job,
        'analysis',
        'Edit plans generated',
        `${narrative.sections.length} sections · ${narrative.shortsPlans.length} short plans · ${formatElapsedMs(analysisElapsedMs)}`,
      ),
      sections: narrative.sections,
      highlights: narrative.highlights,
      longformPlan: narrative.longformPlan,
      shortsPlans: narrative.shortsPlans,
    });

    job = store.upsertJob({
      ...appendActivity(job, 'render', 'Rendering long-form', 'Building stitched 16:9 output'),
      stage: 'render_long',
    });

    const { result: longform, elapsedMs: longformElapsedMs } = await runTimedStep(
      diagnostics,
      'pipeline.render_long',
      {
        jobId,
        stage: 'render_long',
        segments: narrative.longformPlan.segments.length,
      },
      () =>
        renderLongform(
          prepared.sourceVideoPath,
          narrative.longformPlan,
          job.workspaceDir,
          diagnostics,
        ),
    );
    job = store.upsertJob({
      ...appendActivity(
        job,
        'render',
        'Long-form rendered',
        `${path.basename(longform.outputPath)} · ${formatElapsedMs(longformElapsedMs)}`,
      ),
      renders: [longform],
    });

    job = store.upsertJob({
      ...appendActivity(job, 'render', 'Rendering shorts', 'Creating captioned vertical exports'),
      stage: 'render_shorts',
    });

    const configuredShortTargets =
      settings.defaultShortTargets.length > 0
        ? [...new Set(settings.defaultShortTargets)]
        : [PublishTarget.YouTubeShort, PublishTarget.InstagramReel, PublishTarget.TikTok];
    const enabledShortTargets = configuredShortTargets.filter(
      (target) => settings.publishIntegrations[PUBLISH_TARGET_INTEGRATION_KEYS[target]]?.enabled,
    );
    const { result: shortRenders, elapsedMs: shortsElapsedMs } = await runTimedStep(
      diagnostics,
      'pipeline.render_shorts',
      {
        jobId,
        stage: 'render_shorts',
        plans: narrative.shortsPlans.length,
      },
      async () => {
        const renders = [];
        for (const plan of narrative.shortsPlans) {
          for (const target of enabledShortTargets) {
            renders.push(
              await renderShort(
                prepared.sourceVideoPath,
                plan,
                job.workspaceDir,
                target,
                diagnostics,
              ),
            );
          }
        }
        return renders;
      },
    );

    job = store.upsertJob({
      ...appendActivity(
        job,
        'render',
        'Shorts rendered',
        `${shortRenders.length} exports generated · ${formatElapsedMs(shortsElapsedMs)}`,
      ),
      renders: [longform, ...shortRenders],
    });

    job = store.upsertJob({
      ...appendActivity(
        job,
        'publish',
        'Preparing publish bundles',
        'Writing per-platform metadata',
      ),
      stage: 'publish',
    });

    const { result: publishArtifacts, elapsedMs: publishElapsedMs } = await runTimedStep(
      diagnostics,
      'pipeline.publish',
      {
        jobId,
        stage: 'publish',
        renderCount: job.renders.length,
      },
      () =>
        buildPublishArtifacts(
          job.renders,
          job.workspaceDir,
          settings.publishIntegrations,
          diagnostics,
        ),
    );
    job = store.upsertJob({
      ...appendActivity(
        job,
        'attention',
        'Publish action required',
        `${publishArtifacts.length} platform uploads ready · ${formatElapsedMs(publishElapsedMs)}`,
      ),
      publishArtifacts,
      stage: 'completed',
    });

    if (store.getSettings().enablePublishBrowserAssist) {
      const { elapsedMs: assistElapsedMs } = await runTimedStep(
        diagnostics,
        'pipeline.publish_assist',
        {
          jobId,
          artifactCount: publishArtifacts.length,
        },
        () => launchPublishAssist(publishArtifacts, diagnostics),
      );
      job = store.upsertJob(
        appendActivity(
          job,
          'publish',
          'Browser assist launched',
          `${publishArtifacts.length} upload tabs opened · ${formatElapsedMs(assistElapsedMs)}`,
        ),
      );
    }

    emitDiagnostic(diagnostics, {
      type: 'pipeline.completed',
      level: 'info',
      payload: {
        jobId,
        elapsedMs: Date.now() - pipelineStartedAt,
        renderCount: job.renders.length,
        publishArtifactCount: job.publishArtifacts.length,
      },
    });

    return job;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    emitDiagnostic(diagnostics, {
      type: 'pipeline.failed',
      level: 'error',
      payload: {
        jobId,
        stage: job.stage,
        elapsedMs: Date.now() - pipelineStartedAt,
        ...diagnosticErrorPayload(error),
      },
    });
    return store.upsertJob({
      ...appendActivity(job, 'attention', 'Pipeline failed', message),
      stage: 'failed',
      error: message,
    });
  }
}
