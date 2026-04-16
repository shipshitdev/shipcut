import type { ShipcutJob } from '@shipcut/shared';
import { AlertCircle, Button, Card, CardContent } from '@shipcut/ui';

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
      <div className="flex items-center justify-between border-b border-border px-6 py-4">
        <div>
          <h1 className="text-base font-semibold text-primary">Inbox</h1>
          <p className="text-xs text-muted">Failures and manual attention items that still need a decision.</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="flex max-w-5xl flex-col gap-4">
          <Card>
            <CardContent className="p-6">
              {rows.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-xs text-muted">
                  Inbox clear. Nothing needs manual attention right now.
                </div>
              ) : (
                <div className="space-y-2">
                  {rows.map((row) => (
                    <Button
                      key={`${row.jobId}:${row.createdAt}:${row.title}`}
                      variant="ghost"
                      className="h-auto w-full justify-start rounded-lg border border-transparent px-3 py-3 font-normal hover:bg-hover"
                      onClick={() => onSelectJob(row.jobId)}
                    >
                      <div className="flex w-full min-w-0 items-start gap-3">
                        <AlertCircle size={14} className="mt-0.5 shrink-0 text-danger" />
                        <div className="min-w-0 flex-1 text-left">
                          <div className="truncate text-sm font-medium text-primary">{row.title}</div>
                          <div className="mt-1 truncate text-xs text-secondary">{row.jobTitle}</div>
                          <div className="mt-1 line-clamp-2 text-xs leading-5 text-muted">{row.detail}</div>
                        </div>
                        <div className="shrink-0 text-[11px] text-muted">{timeAgo(row.createdAt)}</div>
                      </div>
                    </Button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
