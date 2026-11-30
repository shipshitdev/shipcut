import type { JobActivityEntry, ShipcutJob } from '@shipcut/shared';
import {
  Button,
  Card,
  CardContent,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@shipshitdev/ui';
import { Activity } from 'lucide-react';
import { timeAgo } from '../lib/time';
import { ActivityKindMark } from './entityIcons';

type ActivityViewProps = {
  jobs: ShipcutJob[];
  onSelectJob: (jobId: string) => void;
  onCreateSource?: () => void;
};

type ActivityRow = {
  jobId: string;
  jobTitle: string;
  entry: JobActivityEntry;
};

export function ActivityView({ jobs, onSelectJob, onCreateSource }: ActivityViewProps) {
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
      <div className="flex items-center justify-between border-b border-line px-6 py-4">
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
                <div className="flex flex-col items-center justify-center gap-3 px-6 py-16">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-tertiary">
                    <Activity size={18} className="text-muted" />
                  </div>
                  <div className="text-sm font-semibold text-primary">No activity yet</div>
                  <div className="max-w-xs text-center text-xs leading-5 text-muted">
                    Drop a source to start your first pipeline run.
                  </div>
                  {onCreateSource ? (
                    <Button variant="secondary" size="sm" className="mt-1" onClick={onCreateSource}>
                      New source
                    </Button>
                  ) : null}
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
