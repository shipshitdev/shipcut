import {
  formatSeconds,
  type JobStage,
  PUBLISH_TARGET_LABELS,
  type ShipcutJob,
} from '@shipcut/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  StatCard,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@shipshitdev/ui';
import {
  Clock3,
  ExternalLink,
  FolderOpen,
  Play,
  SlidersHorizontal,
  WandSparkles,
} from 'lucide-react';
import { ActivityKindChip } from './entityIcons';

type JobDetailProps = {
  job: ShipcutJob | null;
  onCreateSource: () => void;
  onOpenSettings: () => void;
  onRetryJob: (jobId: string) => Promise<void>;
  onPauseJob?: (jobId: string) => Promise<void>;
  onResumeJob?: (jobId: string) => Promise<void>;
  onCancelJob?: (jobId: string) => Promise<void>;
  retrying: boolean;
  pausing?: boolean;
  resuming?: boolean;
  canceling?: boolean;
};

const STAGE_ORDER: JobStage[] = [
  'queued',
  'ingest',
  'transcript',
  'analysis',
  'render_long',
  'render_shorts',
  'publish',
  'completed',
];

const STAGE_LABELS: Record<JobStage, string> = {
  queued: 'Queued',
  ingest: 'Ingest',
  transcript: 'Transcript',
  analysis: 'Analysis',
  render_long: 'Long Cut',
  render_shorts: 'Shorts',
  publish: 'Publish',
  completed: 'Completed',
  canceled: 'Canceled',
  failed: 'Failed',
};

function stageSummary(job: ShipcutJob): string {
  if (job.stage === 'completed') {
    return 'Pipeline finished. Review outputs, captions, and publish bundles.';
  }

  if (job.stage === 'failed') {
    return 'Pipeline stopped before completion. Retry once the blocker is cleared.';
  }

  if (job.stage === 'canceled') {
    return 'Pipeline was canceled before completion. Resume or retry from the cached workspace.';
  }

  if (job.stage === 'queued') {
    return 'Source is queued and ready for the next pipeline run.';
  }

  return `${STAGE_LABELS[job.stage]} is the current pipeline stage for this source.`;
}

type StageState = 'done' | 'active' | 'pending' | 'failed';

const STAGE_NODE_CLASS: Record<StageState, string> = {
  done: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300',
  active: 'border-sky-400/70 bg-sky-400/15 text-sky-300',
  pending: 'border-line bg-tertiary text-muted',
  failed: 'border-danger/50 bg-danger/15 text-danger',
};

const STAGE_CONNECTOR_CLASS: Record<'done' | 'pending' | 'failed', string> = {
  done: 'bg-emerald-500/45',
  pending: 'bg-line',
  failed: 'bg-danger/45',
};

function StageRail({ stage }: { stage: JobStage }) {
  const terminalFailure = stage === 'failed' || stage === 'canceled';
  const activeIndex = terminalFailure ? STAGE_ORDER.length - 1 : STAGE_ORDER.indexOf(stage);

  return (
    <div className="rounded-2xl border border-line bg-tertiary/40 px-5 py-4">
      <div className="flex items-center">
        {STAGE_ORDER.map((entry, index) => {
          const state: StageState = terminalFailure
            ? index === STAGE_ORDER.length - 1
              ? 'failed'
              : index < activeIndex
                ? 'done'
                : 'pending'
            : index < activeIndex
              ? 'done'
              : index === activeIndex
                ? 'active'
                : 'pending';

          const connectorState: 'done' | 'pending' | 'failed' = terminalFailure
            ? index < activeIndex - 1
              ? 'done'
              : index === activeIndex - 1
                ? 'failed'
                : 'pending'
            : index < activeIndex
              ? 'done'
              : 'pending';

          return (
            <div key={entry} className="flex flex-1 items-start first:flex-none">
              {index > 0 ? (
                <div className="mt-[13px] h-px flex-1 min-w-[12px]">
                  <div className={`h-full w-full ${STAGE_CONNECTOR_CLASS[connectorState]}`} />
                </div>
              ) : null}
              <div className="flex flex-col items-center gap-2">
                <div
                  className={`relative flex h-7 w-7 items-center justify-center rounded-full border-2 text-[11px] font-semibold tabular-nums ${STAGE_NODE_CLASS[state]}`}
                  aria-current={state === 'active' ? 'step' : undefined}
                  title={STAGE_LABELS[entry]}
                >
                  {state === 'active' ? (
                    <>
                      <span className="absolute inline-flex h-7 w-7 rounded-full bg-sky-400/40 animate-pulse-ring" />
                      <span className="relative z-10">{index + 1}</span>
                    </>
                  ) : (
                    <span>{index + 1}</span>
                  )}
                </div>
                <div
                  className={`text-[10px] font-medium tracking-[0.18em] uppercase ${
                    state === 'active'
                      ? 'text-primary'
                      : state === 'done'
                        ? 'text-secondary'
                        : state === 'failed'
                          ? 'text-danger'
                          : 'text-muted'
                  }`}
                >
                  {STAGE_LABELS[entry]}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

async function openPath(targetPath: string): Promise<void> {
  await window.shipcut.invoke('shell:open-path', { path: targetPath });
}

async function revealPath(targetPath: string): Promise<void> {
  await window.shipcut.invoke('shell:reveal-path', { path: targetPath });
}

async function openExternal(url: string): Promise<void> {
  await window.shipcut.invoke('shell:open-external', { url });
}

export function JobDetail({
  job,
  onCreateSource,
  onOpenSettings,
  onRetryJob,
  onPauseJob,
  onResumeJob,
  onCancelJob,
  retrying,
  pausing = false,
  resuming = false,
  canceling = false,
}: JobDetailProps) {
  if (!job) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <Card className="w-full max-w-2xl">
          <CardHeader>
            <Badge>Workspace</Badge>
            <CardTitle className="mt-2 text-[18px]">No source selected.</CardTitle>
            <CardDescription className="max-w-xl">
              Add a YouTube URL or local file to start the pipeline. ShipCut will resolve
              transcript, build cuts, render outputs, and package the publish handoff from one
              workspace.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-lg border border-line bg-tertiary px-4 py-3 text-[13px] leading-6 text-secondary">
              Reuse captions when they exist. Fall back to local Whisper when they do not.
            </div>
            <div className="rounded-lg border border-line bg-tertiary px-4 py-3 text-[13px] leading-6 text-secondary">
              Auto-build one 5-minute long cut plus five captioned 30s to 60s clips from the same
              transcript.
            </div>
            <div className="flex gap-2">
              <Button className="justify-center" onClick={onCreateSource}>
                <WandSparkles size={16} />
                New Source
              </Button>
              <Button variant="secondary" className="justify-center" onClick={onOpenSettings}>
                <SlidersHorizontal size={16} />
                Settings
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <Tabs key={job.id} defaultValue="overview" className="space-y-6">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_280px] xl:items-start">
        <div className="space-y-5">
          <div className="space-y-3">
            <Badge>{job.source.type === 'youtube' ? 'YouTube source' : 'Local file source'}</Badge>
            <div>
              <h2 className="text-3xl font-semibold tracking-[-0.05em] text-primary">
                {job.title}
              </h2>
              {job.sourceDescription ? (
                <p className="mt-2 max-w-3xl text-sm leading-7 text-secondary line-clamp-4">
                  {job.sourceDescription}
                </p>
              ) : null}
              <p className="mt-2 max-w-3xl text-sm leading-7 text-secondary">
                Workspace: {job.workspaceDir}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => void openPath(job.workspaceDir)}>
              <Play size={14} />
              Open Workspace
            </Button>
            <Button variant="ghost" onClick={() => void revealPath(job.workspaceDir)}>
              <FolderOpen size={14} />
              Reveal
            </Button>
            {job.queueState === 'running' && onPauseJob ? (
              <Button
                variant="secondary"
                onClick={() => void onPauseJob(job.id)}
                disabled={pausing}
              >
                <Clock3 size={14} />
                {pausing ? 'Pausing…' : 'Pause'}
              </Button>
            ) : null}
            {job.queueState === 'paused' && onResumeJob ? (
              <Button
                variant="secondary"
                onClick={() => void onResumeJob(job.id)}
                disabled={resuming}
              >
                <Play size={14} />
                {resuming ? 'Resuming…' : 'Resume'}
              </Button>
            ) : null}
            {(job.queueState === 'running' ||
              job.queueState === 'paused' ||
              job.queueState === 'canceling') &&
            onCancelJob ? (
              <Button variant="ghost" onClick={() => void onCancelJob(job.id)} disabled={canceling}>
                <ExternalLink size={14} />
                {canceling ? 'Canceling…' : 'Cancel'}
              </Button>
            ) : null}
            {job.stage === 'failed' || job.stage === 'canceled' ? (
              <Button
                variant="secondary"
                onClick={() => void onRetryJob(job.id)}
                disabled={retrying}
              >
                <Play size={14} />
                {retrying ? 'Retrying…' : 'Retry'}
              </Button>
            ) : null}
            <Badge>{STAGE_LABELS[job.stage]}</Badge>
            <Badge>{job.queueState}</Badge>
          </div>
        </div>

        {job.thumbnailUrl ? (
          <div className="overflow-hidden rounded-2xl border border-line bg-secondary">
            <img
              src={job.thumbnailUrl}
              alt={job.title}
              className="aspect-video h-auto w-full object-cover"
            />
          </div>
        ) : null}
      </div>

      <StageRail stage={job.stage} />

      <TabsList>
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="transcript">Transcript</TabsTrigger>
        <TabsTrigger value="cuts">Cuts</TabsTrigger>
        <TabsTrigger value="outputs">Outputs</TabsTrigger>
        <TabsTrigger value="activity">Activity</TabsTrigger>
      </TabsList>

      <TabsContent value="overview" className="space-y-6">
        <div className="grid gap-4 lg:grid-cols-4">
          <StatCard
            label="Sections"
            value={job.sections.length}
            subtitle="Narrative blocks extracted from the transcript."
          />
          <StatCard
            label="Highlights"
            value={job.highlights.length}
            subtitle="Candidate moments strong enough to become clips."
          />
          <StatCard
            label="Renders"
            value={job.renders.length}
            subtitle="Final outputs currently available in the workspace."
          />
          <StatCard
            label="Publish"
            value={job.publishArtifacts.length}
            subtitle="Platform handoff bundles waiting for upload."
          />
        </div>

        <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
          <Card>
            <CardHeader>
              <CardTitle>Pipeline Summary</CardTitle>
              <CardDescription>
                Quick read on where this source is and what came out of it.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                <Card>
                  <CardContent className="px-4 py-3">
                    <div className="text-[11px] tracking-[0.18em] text-muted uppercase">
                      Created
                    </div>
                    <div className="mt-2 text-sm text-primary">
                      {new Date(job.createdAt).toLocaleString()}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="px-4 py-3">
                    <div className="text-[11px] tracking-[0.18em] text-muted uppercase">
                      Transcript
                    </div>
                    <div className="mt-2 text-sm text-primary">
                      {job.transcript
                        ? `${job.transcript.source} · ${job.transcript.segments.length} segments`
                        : 'Pending'}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {job.error ? (
                <div className="rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-sm font-semibold text-primary">Pipeline failed</div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void onRetryJob(job.id)}
                      disabled={retrying}
                    >
                      <Play size={14} />
                      {retrying ? 'Retrying…' : 'Retry'}
                    </Button>
                  </div>
                  <div className="mt-1 text-sm leading-6 text-secondary">{job.error}</div>
                </div>
              ) : job.queueState === 'paused' ? (
                <div className="rounded-2xl border border-line bg-tertiary px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-sm font-semibold text-primary">Pipeline paused</div>
                    {onResumeJob ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void onResumeJob(job.id)}
                        disabled={resuming}
                      >
                        <Play size={14} />
                        {resuming ? 'Resuming…' : 'Resume'}
                      </Button>
                    ) : null}
                  </div>
                  <div className="mt-1 text-sm leading-6 text-secondary">
                    Processing is paused and can continue from the persisted task queue.
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-agent/30 bg-agent/10 px-4 py-3">
                  <div className="text-sm font-semibold text-primary">Current stage</div>
                  <div className="mt-1 text-sm leading-6 text-secondary">{stageSummary(job)}</div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Next Actions</CardTitle>
              <CardDescription>
                What still needs attention before this source is fully shipped.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {job.publishArtifacts.length > 0 ? (
                job.publishArtifacts.slice(0, 3).map((artifact) => (
                  <div
                    key={`${artifact.target}-${artifact.metadataPath}`}
                    className="rounded-2xl border border-line bg-tertiary px-4 py-3"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold text-primary">
                          {PUBLISH_TARGET_LABELS[artifact.target]}
                        </div>
                        <div className="mt-1 text-sm leading-6 text-secondary">
                          Upload bundle is ready. Open the target or reveal the metadata locally.
                        </div>
                      </div>
                      <Badge>{artifact.status}</Badge>
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-line bg-tertiary px-4 py-3 text-sm leading-6 text-secondary">
                  No manual publishing tasks are queued right now.
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </TabsContent>

      <TabsContent value="transcript" className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Transcript Source</CardTitle>
            <CardDescription>
              Caption reuse first, local transcription only when needed.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {job.transcript ? (
              <>
                <div className="flex flex-wrap gap-2">
                  <Badge>{job.transcript.source}</Badge>
                  <Badge>{job.transcript.language}</Badge>
                  <Badge>{job.transcript.segments.length} segments</Badge>
                </div>
                <div className="rounded-2xl border border-line bg-tertiary px-4 py-3 text-sm leading-6 text-secondary">
                  {job.transcript.sourcePath}
                </div>
              </>
            ) : (
              <div className="text-sm text-secondary">Transcript is not available yet.</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Transcript Preview</CardTitle>
            <CardDescription>
              First segments from the source timeline, ordered chronologically.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {job.transcript?.segments.slice(0, 24).map((segment) => (
              <div
                key={segment.id}
                className="rounded-2xl border border-line bg-tertiary px-4 py-3"
              >
                <div className="flex items-center gap-2 text-[11px] tracking-[0.18em] text-muted uppercase">
                  <Clock3 size={12} />
                  {formatSeconds(segment.startSec)} → {formatSeconds(segment.endSec)}
                </div>
                <div className="mt-2 text-sm leading-6 text-primary">{segment.text}</div>
              </div>
            )) ?? <div className="text-sm text-secondary">No transcript preview available.</div>}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="cuts" className="space-y-6">
        <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
          <Card>
            <CardHeader>
              <CardTitle>Long-form Cut</CardTitle>
              <CardDescription>Targeting a tighter story from the original source.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {job.longformPlan ? (
                <>
                  <div className="rounded-2xl border border-line bg-tertiary px-4 py-3 text-sm leading-6 text-secondary">
                    {job.longformPlan.description}
                  </div>
                  {job.longformPlan.segments.map((segment) => (
                    <div
                      key={segment.id}
                      className="rounded-2xl border border-line bg-tertiary px-4 py-3"
                    >
                      <div className="text-sm font-semibold text-primary">{segment.title}</div>
                      <div className="mt-1 text-sm text-secondary">
                        {formatSeconds(segment.startSec)} → {formatSeconds(segment.endSec)}
                      </div>
                    </div>
                  ))}
                </>
              ) : (
                <div className="text-sm text-secondary">
                  Long-form plan has not been generated yet.
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Short Candidates</CardTitle>
              <CardDescription>
                Strongest moments currently competing to become shorts.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {job.highlights.slice(0, 6).map((highlight) => (
                <div
                  key={highlight.id}
                  className="rounded-2xl border border-line bg-tertiary px-4 py-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="text-sm font-semibold text-primary">{highlight.title}</div>
                      <div className="mt-1 text-sm leading-6 text-secondary">{highlight.hook}</div>
                    </div>
                    <Badge>{Math.round(highlight.score)}</Badge>
                  </div>
                  <div className="mt-2 text-[11px] tracking-[0.18em] text-muted uppercase">
                    {formatSeconds(highlight.startSec)} → {formatSeconds(highlight.endSec)} ·{' '}
                    {Math.round(highlight.durationSec)}s
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Selected Shorts</CardTitle>
            <CardDescription>Shorts chosen for rendering across enabled targets.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {job.shortsPlans.length > 0 ? (
              job.shortsPlans.map((plan) => (
                <div key={plan.id} className="rounded-2xl border border-line bg-tertiary px-4 py-3">
                  <div className="text-sm font-semibold text-primary">{plan.title}</div>
                  <div className="mt-1 text-sm leading-6 text-secondary">{plan.summary}</div>
                  <div className="mt-3 text-[11px] tracking-[0.18em] text-muted uppercase">
                    {plan.targetDurationSec}s · {formatSeconds(plan.startSec)} →{' '}
                    {formatSeconds(plan.endSec)}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-sm text-secondary">No short plans yet.</div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="outputs" className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Rendered Files</CardTitle>
            <CardDescription>
              Final exports in the workspace, ready for review or handoff.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {job.renders.length > 0 ? (
              job.renders.map((render) => (
                <div
                  key={`${render.target}-${render.outputPath}`}
                  className="rounded-2xl border border-line bg-tertiary px-4 py-4"
                >
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                    <div>
                      <div className="text-sm font-semibold text-primary">{render.title}</div>
                      <div className="mt-1 text-sm leading-6 text-secondary">
                        {render.outputPath}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Badge>{PUBLISH_TARGET_LABELS[render.target]}</Badge>
                        <Badge>{render.kind}</Badge>
                        <Badge>{formatSeconds(render.durationSec)}</Badge>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="secondary" onClick={() => void openPath(render.outputPath)}>
                        <Play size={14} />
                        Open
                      </Button>
                      <Button variant="ghost" onClick={() => void revealPath(render.outputPath)}>
                        <FolderOpen size={14} />
                        Reveal
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-sm text-secondary">No render outputs yet.</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Publish Handoff</CardTitle>
            <CardDescription>
              Metadata and upload targets for each platform-specific export.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {job.publishArtifacts.length > 0 ? (
              job.publishArtifacts.map((artifact) => (
                <div
                  key={`${artifact.target}-${artifact.metadataPath}`}
                  className="rounded-2xl border border-line bg-tertiary px-4 py-4"
                >
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                    <div>
                      <div className="text-sm font-semibold text-primary">
                        {PUBLISH_TARGET_LABELS[artifact.target]}
                      </div>
                      <div className="mt-1 text-sm leading-6 text-secondary">
                        Metadata: {artifact.metadataPath}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        onClick={() => void openExternal(artifact.uploadUrl)}
                      >
                        <ExternalLink size={14} />
                        Open Target
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => void revealPath(artifact.metadataPath)}
                      >
                        <FolderOpen size={14} />
                        Reveal Metadata
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-sm text-secondary">No publish bundles yet.</div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="activity">
        <Card>
          <CardHeader>
            <CardTitle>Activity Timeline</CardTitle>
            <CardDescription>
              Every pipeline event recorded for this source, newest first.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {[...job.activity]
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
              .map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-line bg-tertiary px-4 py-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="mb-3">
                        <ActivityKindChip kind={entry.kind} />
                      </div>
                      <div className="text-sm font-semibold text-primary">{entry.title}</div>
                      {entry.detail && (
                        <div className="mt-1 text-sm leading-6 text-secondary">{entry.detail}</div>
                      )}
                    </div>
                    <div className="text-[11px] tracking-[0.18em] text-muted uppercase">
                      {new Date(entry.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                </div>
              ))}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
