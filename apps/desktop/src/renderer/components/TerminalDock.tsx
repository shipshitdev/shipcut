import type { ShipcutJob, ShipcutMonitorEntry } from '@shipcut/shared';
import {
  Badge,
  Button,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@shipshitdev/ui';
import { ChevronDown, ChevronUp, Search, X } from 'lucide-react';
import { type MouseEvent as ReactMouseEvent, useEffect, useMemo, useState } from 'react';
import {
  ALL_SOURCES_VALUE,
  buildTimeline,
  countAttentionItems,
  formatEntryBody,
  formatTimestamp,
  levelTone,
  MONITOR_LIMIT,
  type MonitorTab,
  matchesTab,
  mergeMonitorEntries,
  sourceLabel,
  summarizeEntry,
} from './terminal-monitor';

type TerminalDockProps = {
  jobs: ShipcutJob[];
  activeJobId: string | null;
  collapsed: boolean;
  height: number;
  onClose: () => void;
  onCollapse: () => void;
  onExpand: () => void;
  onRetryJob: (jobId: string) => Promise<void>;
  onSelectJob: (jobId: string) => void;
  retryingJobId: string | null;
  tabOverride: MonitorTab | null;
  tabOverrideToken: number;
  onResizeMouseDown: (event: ReactMouseEvent<HTMLButtonElement>) => void;
};

function stageTone(state: ReturnType<typeof buildTimeline>[number]['state']): string {
  switch (state) {
    case 'done':
      return 'bg-emerald-400/90';
    case 'active':
      return 'bg-sky-400';
    case 'failed':
      return 'bg-danger';
    default:
      return 'bg-line-strong';
  }
}

async function copyText(value: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(value);
  } catch (error) {
    console.error('Failed to copy monitor text', error);
  }
}

function StageTimeline({ job }: { job: ShipcutJob }) {
  const timeline = buildTimeline(job);

  return (
    <div className="flex min-w-0 flex-col gap-2 border-b border-line bg-secondary px-4 py-3">
      <div className="flex items-center gap-2">
        <div className="truncate text-sm font-medium text-primary">{sourceLabel(job)}</div>
        <Badge>{job.stage}</Badge>
      </div>
      <div className="grid grid-cols-8 gap-2">
        {timeline.map((step) => (
          <div key={step.key} className="space-y-1">
            <div className={`h-1.5 rounded-full ${stageTone(step.state)}`} />
            <div className="truncate text-[10px] font-medium uppercase tracking-[0.18em] text-muted">
              {step.label}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function FleetSummary({ jobs }: { jobs: ShipcutJob[] }) {
  const running = jobs.filter(
    (job) => !['completed', 'failed', 'queued'].includes(job.stage),
  ).length;
  const failed = jobs.filter((job) => job.stage === 'failed').length;
  const completed = jobs.filter((job) => job.stage === 'completed').length;
  const attention = countAttentionItems(jobs);

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line bg-secondary px-4 py-3">
      <Badge>{jobs.length} sources</Badge>
      <Badge>{running} running</Badge>
      <Badge>{failed} failed</Badge>
      <Badge>{completed} completed</Badge>
      <Badge>{attention} attention</Badge>
    </div>
  );
}

function MonitorFeed({
  entries,
  jobsById,
  tab,
  emptyLabel,
  onRetryJob,
  onSelectJob,
  retryingJobId,
}: {
  entries: ShipcutMonitorEntry[];
  jobsById: Map<string, ShipcutJob>;
  tab: MonitorTab;
  emptyLabel: string;
  onRetryJob: (jobId: string) => Promise<void>;
  onSelectJob: (jobId: string) => void;
  retryingJobId: string | null;
}) {
  if (entries.length === 0) {
    return (
      <div className="flex h-full items-center justify-center px-6 py-10 text-sm text-secondary">
        {emptyLabel}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto px-4 py-4">
      <div className="space-y-3">
        {entries.map((entry) => {
          const job = entry.jobId ? (jobsById.get(entry.jobId) ?? null) : null;
          const body = formatEntryBody(entry);

          return (
            <div key={entry.id} className={`rounded-xl border px-4 py-3 ${levelTone(entry.level)}`}>
              <div className="flex flex-wrap items-center gap-2">
                <div className="text-sm font-medium text-primary">{summarizeEntry(entry)}</div>
                {job ? (
                  <button
                    type="button"
                    className="max-w-[360px] truncate text-left"
                    onClick={() => onSelectJob(job.id)}
                  >
                    <Badge>{sourceLabel(job)}</Badge>
                  </button>
                ) : null}
                <Badge>{entry.level}</Badge>
                <div className="ml-auto text-[11px] font-medium tracking-[0.18em] text-muted uppercase">
                  {formatTimestamp(entry.ts)}
                </div>
              </div>
              {tab === 'problems' && job ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-7 px-3 text-xs"
                    onClick={() => onSelectJob(job.id)}
                  >
                    View Source
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-7 px-3 text-xs"
                    onClick={() =>
                      void window.shipcut.invoke('shell:open-path', { path: job.workspaceDir })
                    }
                  >
                    Open Workspace
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-7 px-3 text-xs"
                    onClick={() =>
                      void window.shipcut.invoke('shell:reveal-path', { path: job.workspaceDir })
                    }
                  >
                    Reveal
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-7 px-3 text-xs"
                    onClick={() => void copyText(body || JSON.stringify(entry.payload, null, 2))}
                  >
                    Copy Error
                  </Button>
                  {job.stage === 'failed' ? (
                    <Button
                      type="button"
                      variant="secondary"
                      className="h-7 px-3 text-xs"
                      disabled={retryingJobId === job.id}
                      onClick={() => void onRetryJob(job.id)}
                    >
                      {retryingJobId === job.id ? 'Retrying…' : 'Retry'}
                    </Button>
                  ) : null}
                </div>
              ) : null}
              {body ? (
                <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words text-[12px] leading-6 text-secondary">
                  {body}
                </pre>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function TerminalDock({
  jobs,
  activeJobId,
  collapsed,
  height,
  onClose,
  onCollapse,
  onExpand,
  onRetryJob,
  onSelectJob,
  retryingJobId,
  tabOverride,
  tabOverrideToken,
  onResizeMouseDown,
}: TerminalDockProps) {
  const [entries, setEntries] = useState<ShipcutMonitorEntry[]>([]);
  const [selectedTab, setSelectedTab] = useState<MonitorTab>('events');
  const [selectedSourceId, setSelectedSourceId] = useState<string>(
    activeJobId ?? ALL_SOURCES_VALUE,
  );
  const [sourcePickerOpen, setSourcePickerOpen] = useState(false);

  useEffect(() => {
    let mounted = true;

    void window.shipcut.invoke('monitor:get', { limit: MONITOR_LIMIT }).then((nextEntries) => {
      if (!mounted) return;
      setEntries((current) => mergeMonitorEntries(current, nextEntries));
    });

    const offMonitorEntry = window.shipcut.onMonitorEntry((entry) => {
      setEntries((current) => mergeMonitorEntries(current, [entry]));
    });

    return () => {
      mounted = false;
      offMonitorEntry();
    };
  }, []);

  useEffect(() => {
    if (selectedSourceId === ALL_SOURCES_VALUE) {
      if (!activeJobId && jobs.length === 0) return;
      return;
    }

    if (!jobs.some((job) => job.id === selectedSourceId)) {
      setSelectedSourceId(activeJobId ?? ALL_SOURCES_VALUE);
    }
  }, [activeJobId, jobs, selectedSourceId]);

  useEffect(() => {
    if (!tabOverride) return;
    setSelectedTab(tabOverride);
  }, [tabOverride, tabOverrideToken]);

  const jobsById = useMemo(() => new Map(jobs.map((job) => [job.id, job])), [jobs]);

  const filteredBySource = useMemo(() => {
    const scoped =
      selectedSourceId === ALL_SOURCES_VALUE
        ? entries
        : entries.filter((entry) => entry.jobId === selectedSourceId);

    return [...scoped].reverse();
  }, [entries, selectedSourceId]);

  const tabCounts = useMemo(
    () => ({
      events: filteredBySource.filter((entry) => matchesTab(entry, 'events')).length,
      problems: filteredBySource.filter((entry) => matchesTab(entry, 'problems')).length,
      output: filteredBySource.filter((entry) => matchesTab(entry, 'output')).length,
      debug: filteredBySource.filter((entry) => matchesTab(entry, 'debug')).length,
    }),
    [filteredBySource],
  );

  const filteredEntries = useMemo(
    () => filteredBySource.filter((entry) => matchesTab(entry, selectedTab)),
    [filteredBySource, selectedTab],
  );

  const selectedSourceJob =
    selectedSourceId === ALL_SOURCES_VALUE
      ? null
      : (jobs.find((job) => job.id === selectedSourceId) ?? null);
  const sourceFilterLabel = selectedSourceJob ? sourceLabel(selectedSourceJob) : 'All sources';

  return (
    <div className="flex shrink-0 flex-col border-t border-line bg-primary" style={{ height }}>
      {!collapsed ? (
        <Button
          type="button"
          variant="ghost"
          aria-label="Resize terminal dock"
          className="h-1 w-full shrink-0 cursor-ns-resize rounded-none p-0 transition-colors hover:bg-hover"
          onMouseDown={onResizeMouseDown}
        />
      ) : null}

      {collapsed ? (
        <div className="flex items-center justify-end border-b border-line bg-primary px-4 py-2">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="h-6 w-6 rounded-sm hover:bg-elevated"
            onClick={onExpand}
            title="Expand terminal"
            aria-label="Expand terminal"
          >
            <ChevronUp size={14} className="text-primary" />
          </Button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3 border-b border-line bg-primary px-4 py-2">
            <div className="flex min-w-0 items-center gap-3">
              <div className="text-[11px] font-medium tracking-[0.18em] text-muted uppercase">
                Terminal
              </div>
              <Button
                type="button"
                variant="ghost"
                className="h-8 min-w-[220px] max-w-[420px] justify-between rounded-lg border border-line bg-tertiary px-3 text-[12px] text-primary hover:bg-hover"
                onClick={() => setSourcePickerOpen(true)}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Search size={13} className="text-muted" />
                  <span className="truncate">{sourceFilterLabel}</span>
                </span>
                <ChevronDown size={14} className="text-muted" />
              </Button>
              <Badge>
                {selectedSourceJob ? selectedSourceJob.stage : `${jobs.length} tracked sources`}
              </Badge>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="h-6 w-6 rounded-sm hover:bg-elevated"
                onClick={onCollapse}
                title="Collapse terminal"
                aria-label="Collapse terminal"
              >
                <ChevronDown size={14} className="text-primary" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="h-6 w-6 rounded-sm hover:bg-elevated"
                onClick={onClose}
                title="Close terminal"
                aria-label="Close terminal"
              >
                <X size={14} className="text-primary" />
              </Button>
            </div>
          </div>

          {selectedSourceJob ? (
            <StageTimeline job={selectedSourceJob} />
          ) : (
            <FleetSummary jobs={jobs} />
          )}

          <Tabs
            value={selectedTab}
            onValueChange={(value) => setSelectedTab(value as MonitorTab)}
            className="min-h-0 flex-1"
          >
            <TabsList className="border-b border-line bg-primary px-2">
              <TabsTrigger value="events">
                Events {tabCounts.events > 0 ? `(${tabCounts.events})` : ''}
              </TabsTrigger>
              <TabsTrigger value="problems">
                Issues {tabCounts.problems > 0 ? `(${tabCounts.problems})` : ''}
              </TabsTrigger>
              <TabsTrigger value="output">
                Logs {tabCounts.output > 0 ? `(${tabCounts.output})` : ''}
              </TabsTrigger>
              <TabsTrigger value="debug">
                Debug {tabCounts.debug > 0 ? `(${tabCounts.debug})` : ''}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="events" className="min-h-0 flex-1">
              <MonitorFeed
                entries={filteredEntries}
                jobsById={jobsById}
                tab="events"
                emptyLabel="No source events yet."
                onRetryJob={onRetryJob}
                onSelectJob={onSelectJob}
                retryingJobId={retryingJobId}
              />
            </TabsContent>
            <TabsContent value="problems" className="min-h-0 flex-1">
              <MonitorFeed
                entries={filteredEntries}
                jobsById={jobsById}
                tab="problems"
                emptyLabel="No issues recorded for this source scope."
                onRetryJob={onRetryJob}
                onSelectJob={onSelectJob}
                retryingJobId={retryingJobId}
              />
            </TabsContent>
            <TabsContent value="output" className="min-h-0 flex-1">
              <MonitorFeed
                entries={filteredEntries}
                jobsById={jobsById}
                tab="output"
                emptyLabel="No captured command output yet."
                onRetryJob={onRetryJob}
                onSelectJob={onSelectJob}
                retryingJobId={retryingJobId}
              />
            </TabsContent>
            <TabsContent value="debug" className="min-h-0 flex-1">
              <MonitorFeed
                entries={filteredEntries}
                jobsById={jobsById}
                tab="debug"
                emptyLabel="No debug entries yet."
                onRetryJob={onRetryJob}
                onSelectJob={onSelectJob}
                retryingJobId={retryingJobId}
              />
            </TabsContent>
          </Tabs>

          <CommandDialog open={sourcePickerOpen} onOpenChange={setSourcePickerOpen}>
            <CommandInput placeholder="Filter sources by title or stage..." />
            <CommandList>
              <CommandEmpty>No matching source.</CommandEmpty>
              <CommandGroup heading="Monitor Scope">
                <CommandItem
                  onSelect={() => {
                    setSelectedSourceId(ALL_SOURCES_VALUE);
                    setSourcePickerOpen(false);
                  }}
                >
                  <Search size={14} />
                  <span>All sources</span>
                  <CommandShortcut>{jobs.length}</CommandShortcut>
                </CommandItem>
                {jobs.map((job) => (
                  <CommandItem
                    key={job.id}
                    value={`${sourceLabel(job)} ${job.stage}`}
                    onSelect={() => {
                      setSelectedSourceId(job.id);
                      setSourcePickerOpen(false);
                    }}
                  >
                    <span className="truncate">{sourceLabel(job)}</span>
                    <CommandShortcut>{job.stage}</CommandShortcut>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </CommandDialog>
        </>
      )}
    </div>
  );
}
