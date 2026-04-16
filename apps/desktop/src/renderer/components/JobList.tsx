import type { ShipcutJob } from '@shipcut/shared';
import { Badge, Film, Scissors } from '@shipcut/ui';

type JobListProps = {
  activeJobId: string | null;
  jobs: ShipcutJob[];
  onSelect(jobId: string): void;
};

export function JobList({ activeJobId, jobs, onSelect }: JobListProps) {
  return (
    <div className="space-y-3">
      {jobs.map((job) => (
        <button
          key={job.id}
          type="button"
          onClick={() => onSelect(job.id)}
          className={`w-full rounded-2xl border p-4 text-left transition-colors ${
            activeJobId === job.id
              ? 'border-white/20 bg-white/[0.06]'
              : 'border-white/8 bg-white/[0.03] hover:bg-white/[0.05]'
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-primary">{job.title}</div>
              <div className="mt-1 text-xs text-muted">{job.stage}</div>
            </div>
            <Badge>{job.source.type}</Badge>
          </div>
          <div className="mt-4 flex items-center gap-4 text-xs text-secondary">
            <span className="inline-flex items-center gap-2">
              <Film size={14} />
              {job.renders.filter((render) => render.kind === 'longform').length}
            </span>
            <span className="inline-flex items-center gap-2">
              <Scissors size={14} />
              {job.renders.filter((render) => render.kind === 'short').length}
            </span>
          </div>
        </button>
      ))}
    </div>
  );
}
