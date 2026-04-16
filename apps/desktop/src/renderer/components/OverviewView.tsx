import type { JobActivityEntry, ShipcutJob } from '@shipcut/shared';
import {
  Activity,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Film,
  Folder,
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  WandSparkles,
} from '@shipcut/ui';
import { useState, type ReactNode } from 'react';
import { ActivityKindMark, SourceTypeMark } from './entityIcons';

type OverviewViewProps = {
  jobs: ShipcutJob[];
  onCreateSource: () => void;
  onSelectJob: (jobId: string) => void;
};

type StatCardProps = {
  label: string;
  value: number | string;
  subtitle: string;
  tone?: 'default' | 'agent' | 'success';
  icon?: ReactNode;
};

type ActivityRow = {
  jobId: string;
  jobTitle: string;
  entry: JobActivityEntry;
};

function StatCard({ label, value, subtitle, tone = 'default', icon }: StatCardProps) {
  const toneClass =
    tone === 'agent'
      ? 'border-agent/35 bg-agent/[0.04]'
      : tone === 'success'
        ? 'border-success/40 bg-success/5'
        : '';

  return (
    <Card className={toneClass ? `h-full ${toneClass}` : 'h-full'}>
      <CardContent className="p-5 pt-5">
        <div className="flex items-start justify-between">
          <div className="text-3xl font-semibold text-primary">{value}</div>
          {icon ? <div className="text-secondary">{icon}</div> : null}
        </div>
        <div className="mt-1 text-xs tracking-[0.12em] text-secondary uppercase">{label}</div>
        <div className="mt-2 text-[11px] text-muted">{subtitle}</div>
      </CardContent>
    </Card>
  );
}

function timeAgo(timestamp: string): string {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function OverviewView({ jobs, onCreateSource, onSelectJob }: OverviewViewProps) {
  const PAGE_SIZE = 5;
  const [sourcesPage, setSourcesPage] = useState(1);
  const [activityPage, setActivityPage] = useState(1);
  const orderedJobs = [...jobs].sort((left, right) =>
    right.updatedAt.localeCompare(left.updatedAt),
  );
  const activeJobs = orderedJobs.filter((job) => !['completed', 'failed'].includes(job.stage));
  const readyToPublish = orderedJobs.filter((job) => job.publishArtifacts.length > 0);
  const totalOutputs = orderedJobs.reduce((count, job) => count + job.renders.length, 0);
  const recentActivity: ActivityRow[] = orderedJobs
    .flatMap((job) =>
      job.activity.map((entry) => ({
        jobId: job.id,
        jobTitle: job.title,
        entry,
      })),
    )
    .sort((left, right) => right.entry.createdAt.localeCompare(left.entry.createdAt));

  const sourcesTotalPages = Math.max(1, Math.ceil(orderedJobs.length / PAGE_SIZE));
  const activityTotalPages = Math.max(1, Math.ceil(recentActivity.length / PAGE_SIZE));
  const currentSourcesPage = Math.min(sourcesPage, sourcesTotalPages);
  const currentActivityPage = Math.min(activityPage, activityTotalPages);
  const visibleSources = orderedJobs.slice(
    (currentSourcesPage - 1) * PAGE_SIZE,
    currentSourcesPage * PAGE_SIZE,
  );
  const visibleActivity = recentActivity.slice(
    (currentActivityPage - 1) * PAGE_SIZE,
    currentActivityPage * PAGE_SIZE,
  );

  const stats = [
    {
      label: 'Sources',
      value: orderedJobs.length,
      subtitle: orderedJobs.length > 0 ? 'Loaded into this workspace' : 'Load your first source',
      icon: <Folder size={18} />,
    },
    {
      label: 'In Progress',
      value: activeJobs.length,
      subtitle:
        activeJobs.length > 0
          ? 'Pipelines currently ingesting, transcribing, or rendering'
          : 'No active pipeline right now',
      tone: activeJobs.length > 0 ? ('agent' as const) : ('default' as const),
      icon: <Activity size={18} />,
    },
    {
      label: 'Ready To Publish',
      value: readyToPublish.length,
      subtitle:
        readyToPublish.length > 0
          ? 'Sources waiting on upload handoff'
          : 'Nothing queued for upload',
      icon: <WandSparkles size={18} />,
    },
    {
      label: 'Rendered Outputs',
      value: totalOutputs,
      subtitle:
        totalOutputs > 0
          ? 'Long cuts and shorts generated so far'
          : 'Outputs appear here after render',
      tone: totalOutputs > 0 ? ('success' as const) : ('default' as const),
      icon: <Film size={18} />,
    },
  ];

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-primary">
      <div className="flex items-center justify-between border-b border-border px-6 py-4">
        <div>
          <h1 className="text-base font-semibold text-primary">Overview</h1>
          <p className="text-xs text-muted">
            Source-first workspace for ingest, transcript, edit planning, renders, and publish
            handoff.
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="flex max-w-5xl flex-col gap-6">
          <div className="flex gap-4">
            {stats.map((card) => (
              <div key={card.label} className="min-w-0 flex-1">
                <StatCard {...card} />
              </div>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Load A Source</CardTitle>
              <CardDescription>
                Paste a YouTube URL or drop a local file. ShipCut will keep the transcript, edit
                plan, renders, and publish bundle in one workspace.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-3">
              <Button onClick={onCreateSource}>
                <WandSparkles size={14} />
                Add Source
              </Button>
              <div className="rounded-md border border-border bg-tertiary px-2 py-1 text-[11px] text-secondary">
                Drop local video files anywhere in the app
              </div>
              <div className="rounded-md border border-border bg-tertiary px-2 py-1 text-[11px] text-secondary">
                YouTube subtitles reused first
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Recent Sources</CardTitle>
                <CardDescription>Latest videos loaded into this workspace.</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {orderedJobs.length === 0 ? (
                  <div className="mx-5 mb-5 rounded-lg border border-dashed border-border px-4 py-6 text-center text-xs text-muted">
                    No sources yet. Start with a YouTube URL or drop a file.
                  </div>
                ) : (
                  <Table>
                    <TableHeader className="sr-only">
                      <TableRow>
                        <TableHead>Source</TableHead>
                        <TableHead>Title</TableHead>
                        <TableHead>Time</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {visibleSources.map((job) => (
                        <TableRow
                          key={job.id}
                          className="cursor-pointer hover:bg-hover"
                          onClick={() => onSelectJob(job.id)}
                        >
                          <TableCell className="w-px whitespace-nowrap pr-2 align-top pt-2.5">
                            <SourceTypeMark sourceType={job.source.type} compact />
                          </TableCell>
                          <TableCell className="max-w-0 w-full">
                            <div className="truncate text-[12px] text-primary">{job.title}</div>
                            <div className="truncate text-[11px] text-secondary capitalize">
                              {job.source.type === 'youtube' ? 'YouTube' : 'Local file'} ·{' '}
                              {job.stage.replace(/_/g, ' ')}
                            </div>
                          </TableCell>
                          <TableCell className="w-px whitespace-nowrap text-right text-[10px] text-muted align-top pt-2.5">
                            {timeAgo(job.updatedAt)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
              {sourcesTotalPages > 1 ? (
                <CardFooter className="px-5 pb-4 pt-0">
                  <Pagination
                    page={currentSourcesPage}
                    totalPages={sourcesTotalPages}
                    onPageChange={setSourcesPage}
                    className="w-full"
                  />
                </CardFooter>
              ) : null}
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recent Activity</CardTitle>
                <CardDescription>Latest pipeline events across your sources.</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {recentActivity.length === 0 ? (
                  <div className="mx-5 mb-5 rounded-lg border border-dashed border-border px-4 py-6 text-center text-xs text-muted">
                    Activity appears once a source starts moving through the pipeline.
                  </div>
                ) : (
                  <Table>
                    <TableHeader className="sr-only">
                      <TableRow>
                        <TableHead>Stage</TableHead>
                        <TableHead>Activity</TableHead>
                        <TableHead>Time</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {visibleActivity.map(({ jobId, jobTitle, entry }) => (
                        <TableRow
                          key={entry.id}
                          className="cursor-pointer hover:bg-hover"
                          onClick={() => onSelectJob(jobId)}
                        >
                          <TableCell className="w-px whitespace-nowrap pr-2 align-top pt-2.5">
                            <ActivityKindMark kind={entry.kind} />
                          </TableCell>
                          <TableCell className="max-w-0 w-full">
                            <div className="truncate text-[12px] text-primary">{entry.title}</div>
                            <div className="truncate text-[11px] text-secondary capitalize">
                              {entry.kind} · {jobTitle}
                            </div>
                            {entry.detail ? (
                              <div className="truncate text-[11px] text-muted">{entry.detail}</div>
                            ) : null}
                          </TableCell>
                          <TableCell className="w-px whitespace-nowrap text-right text-[10px] text-muted align-top pt-2.5">
                            {timeAgo(entry.createdAt)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
              {activityTotalPages > 1 ? (
                <CardFooter className="px-5 pb-4 pt-0">
                  <Pagination
                    page={currentActivityPage}
                    totalPages={activityTotalPages}
                    onPageChange={setActivityPage}
                    className="w-full"
                  />
                </CardFooter>
              ) : null}
            </Card>
          </div>

          {readyToPublish.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Publish Queue</CardTitle>
                <CardDescription>
                  Sources that already have upload bundles waiting on you.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="space-y-2">
                  {readyToPublish.slice(0, 4).map((job) => (
                    <Button
                      key={job.id}
                      variant="ghost"
                      className="h-auto w-full justify-start rounded-lg border border-transparent px-3 py-3 font-normal hover:bg-hover"
                      onClick={() => onSelectJob(job.id)}
                    >
                      <div className="flex w-full min-w-0 items-start gap-3">
                        <Film size={14} className="mt-0.5 shrink-0 text-secondary" />
                        <div className="min-w-0 flex-1 text-left">
                          <div className="truncate text-sm font-medium text-primary">
                            {job.title}
                          </div>
                          <div className="mt-1 text-xs text-secondary">
                            {job.publishArtifacts.length} publish bundle
                            {job.publishArtifacts.length === 1 ? '' : 's'} ready
                          </div>
                        </div>
                      </div>
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
