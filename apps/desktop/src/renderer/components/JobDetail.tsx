import { formatSeconds, PublishTarget, type JobStage, type ShipcutJob } from '@shipcut/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Clock3,
  ExternalLink,
  FolderOpen,
  Play,
  SlidersHorizontal,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  WandSparkles,
} from '@shipcut/ui';
import { ActivityKindChip } from './entityIcons';

type JobDetailProps = {
  job: ShipcutJob | null;
  onCreateSource: () => void;
  onOpenSettings: () => void;
  onRetryJob: (jobId: string) => Promise<void>;
  retrying: boolean;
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
  failed: 'Failed',
};

const TARGET_LABELS: Record<PublishTarget, string> = {
  [PublishTarget.YouTubeLong]: 'YouTube Long',
  [PublishTarget.YouTubeShort]: 'YouTube Short',
  [PublishTarget.InstagramReel]: 'Instagram Reel',
  [PublishTarget.TikTok]: 'TikTok',
  [PublishTarget.XTimeline]: 'X / Timeline',
};

function StageRail({ stage }: { stage: JobStage }) {
  const activeIndex = stage === 'failed' ? STAGE_ORDER.length - 1 : STAGE_ORDER.indexOf(stage);

  return (
    <div className="grid gap-3 md:grid-cols-4 xl:grid-cols-8">
      {STAGE_ORDER.map((entry, index) => {
        const state =
          stage === 'failed'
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

        return (
          <div
            key={entry}
            className={`rounded-2xl border px-3 py-3 ${
              state === 'done'
                ? 'border-emerald-500/30 bg-emerald-500/10'
                : state === 'active'
                  ? 'border-sky-500/30 bg-sky-500/10'
                  : state === 'failed'
                    ? 'border-red-500/30 bg-red-500/10'
                    : 'border-white/8 bg-black/20'
            }`}
          >
            <div className="text-[11px] font-medium tracking-[0.18em] text-muted uppercase">Stage</div>
            <div className="mt-2 text-sm font-semibold text-primary">{STAGE_LABELS[entry]}</div>
          </div>
        );
      })}
    </div>
  );
}

function StatCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: number | string;
  detail: string;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="text-[11px] font-medium tracking-[0.18em] text-muted uppercase">{label}</div>
        <div className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-primary">{value}</div>
        <div className="mt-2 text-sm leading-6 text-secondary">{detail}</div>
      </CardContent>
    </Card>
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
  retrying,
}: JobDetailProps) {
  if (!job) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <Card className="w-full max-w-2xl">
          <CardHeader>
            <Badge>Workspace</Badge>
            <CardTitle className="mt-2 text-[18px]">
              No source selected.
            </CardTitle>
            <CardDescription className="max-w-xl">
              Add a YouTube URL or local file to start the pipeline. ShipCut will resolve
              transcript, build cuts, render outputs, and package the publish handoff from one
              workspace.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-lg border border-border bg-tertiary px-4 py-3 text-[13px] leading-6 text-secondary">
              Reuse captions when they exist. Fall back to local Whisper when they do not.
            </div>
            <div className="rounded-lg border border-border bg-tertiary px-4 py-3 text-[13px] leading-6 text-secondary">
              Auto-build one long cut plus 15s / 30s / 60s clips from the same transcript.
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
              <h2 className="text-3xl font-semibold tracking-[-0.05em] text-primary">{job.title}</h2>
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
            {job.stage === 'failed' ? (
              <Button variant="secondary" onClick={() => void onRetryJob(job.id)} disabled={retrying}>
                <Play size={14} />
                {retrying ? 'Retrying…' : 'Retry'}
              </Button>
            ) : null}
            <Badge>{STAGE_LABELS[job.stage]}</Badge>
          </div>
        </div>

        {job.thumbnailUrl ? (
          <div className="overflow-hidden rounded-2xl border border-border bg-secondary">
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
            detail="Narrative blocks extracted from the transcript."
          />
          <StatCard
            label="Highlights"
            value={job.highlights.length}
            detail="Candidate moments strong enough to become clips."
          />
          <StatCard
            label="Renders"
            value={job.renders.length}
            detail="Final outputs currently available in the workspace."
          />
          <StatCard
            label="Publish"
            value={job.publishArtifacts.length}
            detail="Platform handoff bundles waiting for upload."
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
                    <div className="text-[11px] tracking-[0.18em] text-muted uppercase">Created</div>
                    <div className="mt-2 text-sm text-primary">
                      {new Date(job.createdAt).toLocaleString()}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="px-4 py-3">
                    <div className="text-[11px] tracking-[0.18em] text-muted uppercase">Transcript</div>
                    <div className="mt-2 text-sm text-primary">
                      {job.transcript
                        ? `${job.transcript.source} · ${job.transcript.segments.length} segments`
                        : 'Pending'}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {job.error ? (
                <div className="rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-3">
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
              ) : (
                <div className="rounded-2xl border border-sky-500/20 bg-sky-500/8 px-4 py-3">
                  <div className="text-sm font-semibold text-primary">Current stage</div>
                  <div className="mt-1 text-sm leading-6 text-secondary">
                    {STAGE_LABELS[job.stage]} is the latest completed checkpoint for this source.
                  </div>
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
                    className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold text-primary">
                          {TARGET_LABELS[artifact.target]}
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
                <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3 text-sm leading-6 text-secondary">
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
                <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3 text-sm leading-6 text-secondary">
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
                className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3"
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
              <CardDescription>
                Targeting a tighter story from the original source.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {job.longformPlan ? (
                <>
                  <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3 text-sm leading-6 text-secondary">
                    {job.longformPlan.description}
                  </div>
                  {job.longformPlan.segments.map((segment) => (
                    <div
                      key={segment.id}
                      className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3"
                    >
                      <div className="text-sm font-semibold text-primary">{segment.title}</div>
                      <div className="mt-1 text-sm text-secondary">
                        {formatSeconds(segment.startSec)} → {formatSeconds(segment.endSec)}
                      </div>
                    </div>
                  ))}
                </>
              ) : (
                <div className="text-sm text-secondary">Long-form plan has not been generated yet.</div>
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
                  className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3"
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
                <div
                  key={plan.id}
                  className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3"
                >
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
                  className="rounded-2xl border border-white/8 bg-black/20 px-4 py-4"
                >
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                    <div>
                      <div className="text-sm font-semibold text-primary">{render.title}</div>
                      <div className="mt-1 text-sm leading-6 text-secondary">{render.outputPath}</div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Badge>{TARGET_LABELS[render.target]}</Badge>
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
                  className="rounded-2xl border border-white/8 bg-black/20 px-4 py-4"
                >
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                    <div>
                      <div className="text-sm font-semibold text-primary">
                        {TARGET_LABELS[artifact.target]}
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
                  className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3"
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
