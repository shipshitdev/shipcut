import type { ShipcutJob } from '@shipcut/shared';
import {
  Card,
  CardContent,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@shipshitdev/ui';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { timeAgo } from '../lib/time';

type InboxViewProps = {
  jobs: ShipcutJob[];
  onSelectJob: (jobId: string) => void;
};

type InboxRow = {
  jobId: string;
  jobTitle: string;
  title: string;
  detail: string;
  createdAt: string;
};

function buildInboxRows(jobs: ShipcutJob[]): InboxRow[] {
  const rows: InboxRow[] = [];

  for (const job of jobs) {
    if (job.stage === 'failed') {
      rows.push({
        jobId: job.id,
        jobTitle: job.title,
        title: 'Pipeline failed',
        detail: job.error ?? 'This source needs attention before it can continue.',
        createdAt: job.updatedAt,
      });
    }

    for (const entry of job.activity) {
      if (entry.kind !== 'attention') continue;
      rows.push({
        jobId: job.id,
        jobTitle: job.title,
        title: entry.title,
        detail: entry.detail ?? 'Manual attention required.',
        createdAt: entry.createdAt,
      });
    }
  }

  return rows.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export function InboxView({ jobs, onSelectJob }: InboxViewProps) {
  const rows = buildInboxRows(jobs);

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-primary">
      <div className="flex items-center justify-between border-b border-line px-6 py-4">
        <div>
          <h1 className="text-base font-semibold text-primary">Inbox</h1>
          <p className="text-xs text-muted">
            Failures and manual attention items that still need a decision.
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="flex max-w-5xl flex-col gap-4">
          <Card>
            <CardContent className="p-0">
              {rows.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 px-6 py-16">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border border-success/30 bg-success/10">
                    <CheckCircle2 size={18} className="text-success" />
                  </div>
                  <div className="text-sm font-semibold text-primary">Inbox clear</div>
                  <div className="max-w-xs text-center text-xs leading-5 text-muted">
                    Failed jobs and manual attention items land here.
                  </div>
                </div>
              ) : (
                <Table>
                  <TableHeader className="sr-only">
                    <TableRow>
                      <TableHead>Status</TableHead>
                      <TableHead>Notification</TableHead>
                      <TableHead>Time</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow
                        key={`${row.jobId}:${row.createdAt}:${row.title}`}
                        className="cursor-pointer hover:bg-hover"
                        onClick={() => onSelectJob(row.jobId)}
                      >
                        <TableCell className="w-px whitespace-nowrap pr-2 align-top pt-2.5">
                          <AlertCircle size={14} className="mt-0.5 shrink-0 text-danger" />
                        </TableCell>
                        <TableCell className="max-w-0 w-full">
                          <div className="truncate text-[12px] font-medium text-primary">
                            {row.title}
                          </div>
                          <div className="truncate text-[11px] text-secondary">{row.jobTitle}</div>
                          <div className="truncate text-[11px] text-muted">{row.detail}</div>
                        </TableCell>
                        <TableCell className="w-px whitespace-nowrap text-right text-[10px] text-muted align-top pt-2.5">
                          {timeAgo(row.createdAt)}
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
