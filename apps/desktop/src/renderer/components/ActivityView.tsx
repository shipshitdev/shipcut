import type { JobActivityEntry, ShipcutJob } from '@shipcut/shared';
import {
  Card,
  CardContent,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@shipcut/ui';
import { ActivityKindMark } from './entityIcons';

type ActivityViewProps = {
  jobs: ShipcutJob[];
  onSelectJob: (jobId: string) => void;
};

type ActivityRow = {
  jobId: string;
  jobTitle: string;
  entry: JobActivityEntry;
};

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

export function ActivityView({ jobs, onSelectJob }: ActivityViewProps) {
  const recentActivity: ActivityRow[] = jobs
    .flatMap((job) =>
      job.activity.map((entry) => ({
        jobId: job.id,
        jobTitle: job.title,
        entry,
      })),
    )
    .sort((left, right) => right.entry.createdAt.localeCompare(left.entry.createdAt));

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-primary">
      <div className="flex items-center justify-between border-b border-border px-6 py-4">
        <div>
          <h1 className="text-base font-semibold text-primary">Activity</h1>
          <p className="text-xs text-muted">
            Latest pipeline events across every source in this workspace.
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="flex max-w-5xl flex-col gap-4">
          <Card>
            <CardContent className="p-0">
              {recentActivity.length === 0 ? (
                <div className="mx-5 mb-5 rounded-lg border border-dashed border-border px-4 py-6 text-center text-xs text-muted">
                  No activity yet. Start a source to populate the feed.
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
                    {recentActivity.map(({ jobId, jobTitle, entry }) => (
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
          </Card>
        </div>
      </div>
    </div>
  );
}
