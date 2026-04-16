import type { ShipcutJob } from '@shipcut/shared';
import { Activity, Button, cn, DollarSign, Inbox, LayoutGrid, Play, Plus, Settings2, Sparkles } from '@shipcut/ui';
import { SourceTypeMark } from './entityIcons';

export type ShipcutAppView = 'overview' | 'inbox' | 'activity' | 'costs' | 'skills' | 'project';

type SidebarProps = {
  activeJobId: string | null;
  collapsed: boolean;
  jobs: ShipcutJob[];
  view: ShipcutAppView;
  width: number;
  onCreateSource: () => void;
  onOpenSettings: () => void;
  onSelectJob: (jobId: string) => void;
  onSelectView: (view: ShipcutAppView) => void;
};

function formatUpdatedAt(timestamp: string): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function Sidebar({
  activeJobId,
  collapsed,
  jobs,
  view,
  width,
  onCreateSource,
  onOpenSettings,
  onSelectJob,
  onSelectView,
}: SidebarProps) {
  if (collapsed) {
    return null;
  }

  const orderedJobs = [...jobs].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));

  return (
    <aside
      data-project-sidebar
      className="relative flex shrink-0 flex-col border-r border-border bg-primary"
      style={{ width, minWidth: width }}
    >
      <div className="px-2 pt-3 space-y-0.5">
        <Button
          variant="ghost"
          className={cn(
            'h-auto w-full justify-start gap-2 pl-3 pr-5 py-2 text-[13px] font-normal text-secondary app-region-no-drag',
            view === 'overview' && 'bg-tertiary text-primary font-medium',
          )}
          onClick={() => onSelectView('overview')}
        >
          <LayoutGrid size={14} className="shrink-0 text-secondary" />
          <span className="flex-1 truncate">Overview</span>
        </Button>

        <Button
          variant="ghost"
          className={cn(
            'h-auto w-full justify-start gap-2 pl-3 pr-5 py-2 text-[13px] font-normal text-secondary app-region-no-drag',
            view === 'inbox' && 'bg-tertiary text-primary font-medium',
          )}
          onClick={() => onSelectView('inbox')}
        >
          <Inbox size={14} className="shrink-0 text-secondary" />
          <span className="flex-1 truncate">Inbox</span>
        </Button>

        <Button
          variant="ghost"
          className={cn(
            'h-auto w-full justify-start gap-2 pl-3 pr-5 py-2 text-[13px] font-normal text-secondary app-region-no-drag',
            view === 'activity' && 'bg-tertiary text-primary font-medium',
          )}
          onClick={() => onSelectView('activity')}
        >
          <Activity size={14} className="shrink-0 text-secondary" />
          <span className="flex-1 truncate">Activity</span>
        </Button>

        <Button
          variant="ghost"
          className={cn(
            'h-auto w-full justify-start gap-2 pl-3 pr-5 py-2 text-[13px] font-normal text-secondary app-region-no-drag',
            view === 'costs' && 'bg-tertiary text-primary font-medium',
          )}
          onClick={() => onSelectView('costs')}
        >
          <DollarSign size={14} className="shrink-0 text-secondary" />
          <span className="flex-1 truncate">Costs</span>
        </Button>

        <Button
          variant="ghost"
          className={cn(
            'h-auto w-full justify-start gap-2 pl-3 pr-5 py-2 text-[13px] font-normal text-secondary app-region-no-drag',
            view === 'skills' && 'bg-tertiary text-primary font-medium',
          )}
          onClick={() => onSelectView('skills')}
        >
          <Sparkles size={14} className="shrink-0 text-secondary" />
          <span className="flex-1 truncate">Skills</span>
        </Button>
      </div>

      <div className="mt-3 flex items-center justify-between px-4 text-[10px] font-semibold uppercase tracking-wider text-muted">
        <span>Sources</span>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-xs"
            className="text-muted app-region-no-drag"
            title="Settings"
            aria-label="Settings"
            onClick={onOpenSettings}
          >
            <Settings2 size={14} />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            className="text-muted app-region-no-drag"
            title="Add source"
            aria-label="Add source"
            onClick={onCreateSource}
          >
            <Plus size={14} />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-1" data-project-list>
        {orderedJobs.length === 0 ? (
          <div className="px-2 pt-2">
            <div className="rounded-lg border border-dashed border-border px-4 py-4 text-[13px] leading-6 text-secondary">
              Load a YouTube URL or drop a local file to start.
            </div>
          </div>
        ) : (
          orderedJobs.map((job) => {
            const active = view === 'project' && activeJobId === job.id;
            return (
              <div key={job.id} className="relative">
                <Button
                  variant="ghost"
                  className={cn(
                    'h-auto w-full justify-start gap-2 pl-3 pr-3 py-2 text-[13px] font-normal app-region-no-drag',
                    active
                      ? 'bg-tertiary text-primary font-medium'
                      : 'text-secondary hover:bg-hover hover:text-primary',
                  )}
                  onClick={() => onSelectJob(job.id)}
                >
                  <SourceTypeMark sourceType={job.source.type} compact className="shrink-0" />
                  <div className="min-w-0 flex-1 text-left">
                    <div className="truncate">{job.title}</div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-muted">
                      <span>{job.source.type === 'youtube' ? 'YouTube' : 'Local file'}</span>
                      <span>•</span>
                      <span>{formatUpdatedAt(job.updatedAt)}</span>
                    </div>
                  </div>
                </Button>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
