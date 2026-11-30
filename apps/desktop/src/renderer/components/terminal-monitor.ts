import type { ShipcutJob, ShipcutMonitorEntry } from '@shipcut/shared';

export type MonitorTab = 'events' | 'problems' | 'output' | 'debug';
export type TimelineState = 'done' | 'active' | 'pending' | 'failed';
export type TimelineStep = {
  key: string;
  label: string;
  state: TimelineState;
};

export const ALL_SOURCES_VALUE = '__all_sources__';
export const MONITOR_LIMIT = 1_200;
const STAGE_ORDER = [
  'queued',
  'ingest',
  'transcript',
  'analysis',
  'render_long',
  'render_shorts',
  'publish',
  'completed',
] as const;
const STAGE_LABELS: Record<(typeof STAGE_ORDER)[number] | 'failed', string> = {
  queued: 'Queued',
  ingest: 'Ingest',
  transcript: 'Transcript',
  analysis: 'Analysis',
  render_long: 'Long',
  render_shorts: 'Shorts',
  publish: 'Publish',
  completed: 'Done',
  failed: 'Failed',
};

export function commandName(command: string): string {
  return command.split(/[\\/]/).pop() ?? command;
}

export function formatDurationMs(value: number): string {
  if (value < 1_000) return `${value}ms`;
  if (value < 10_000) return `${(value / 1_000).toFixed(1)}s`;
  return `${Math.round(value / 1_000)}s`;
}

export function humanizeToken(value: string): string {
  return value
    .split(/[\W_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function sourceLabel(job: ShipcutJob): string {
  if (job.source.type === 'youtube') {
    return job.title || job.source.url;
  }

  const parts = job.source.filePath.split(/[\\/]/);
  return job.title || parts[parts.length - 1] || 'Local file';
}

export function isOutputEntry(entry: ShipcutMonitorEntry): boolean {
  return entry.type === 'command.output';
}

export function isProblemEntry(entry: ShipcutMonitorEntry): boolean {
  return (
    entry.level === 'warn' ||
    entry.level === 'error' ||
    entry.type.endsWith('.failed') ||
    entry.type.includes('spawn_failed')
  );
}

export function isDebugEntry(entry: ShipcutMonitorEntry): boolean {
  return !isOutputEntry(entry) && (entry.level === 'debug' || entry.type.startsWith('ipc.'));
}

export function matchesTab(entry: ShipcutMonitorEntry, tab: MonitorTab): boolean {
  switch (tab) {
    case 'output':
      return isOutputEntry(entry);
    case 'problems':
      return isProblemEntry(entry);
    case 'debug':
      return isDebugEntry(entry);
    case 'events':
    default:
      return !isOutputEntry(entry) && !isProblemEntry(entry) && !isDebugEntry(entry);
  }
}

export function summarizeEntry(entry: ShipcutMonitorEntry): string {
  const payload = entry.payload;
  const pipelineMatch = entry.type.match(/^pipeline\.([^.]+)\.(started|completed|failed)$/);
  if (pipelineMatch) {
    return `${humanizeToken(pipelineMatch[1])} ${pipelineMatch[2]}`;
  }

  switch (entry.type) {
    case 'job.created':
      return 'Source created';
    case 'job.requested':
      return payload.trigger === 'retry' ? 'Retry requested' : 'Run requested';
    case 'job.finished':
      return payload.stage === 'completed' ? 'Job finished' : 'Job updated';
    case 'pipeline.started':
      return 'Pipeline started';
    case 'pipeline.completed':
      return 'Pipeline completed';
    case 'pipeline.failed':
      return 'Pipeline failed';
    case 'command.output':
      return `${String(payload.stream ?? 'output')} · ${commandName(String(payload.command ?? 'command'))}`;
    case 'command.started':
      return `${commandName(String(payload.command ?? 'command'))} started`;
    case 'command.completed':
      return `${commandName(String(payload.command ?? 'command'))} completed`;
    case 'command.failed':
      return `${commandName(String(payload.command ?? 'command'))} failed`;
    case 'main.uncaught_exception':
      return 'Uncaught exception';
    case 'main.unhandled_rejection':
      return 'Unhandled rejection';
    default:
      return humanizeToken(entry.type);
  }
}

export function formatEntryBody(entry: ShipcutMonitorEntry): string {
  const payload = entry.payload;

  if (entry.type === 'command.output') {
    return String(payload.text ?? '').trimEnd();
  }

  const problemParts = [
    typeof payload.error === 'string' ? payload.error : null,
    typeof payload.stderrTail === 'string' ? payload.stderrTail : null,
    typeof payload.stdoutTail === 'string' ? payload.stdoutTail : null,
    typeof payload.errorStack === 'string' ? payload.errorStack : null,
  ].filter(Boolean);

  if (problemParts.length > 0) {
    return problemParts.join('\n\n').trim();
  }

  const detailParts = [
    typeof payload.stage === 'string' ? `stage: ${payload.stage}` : null,
    typeof payload.elapsedMs === 'number'
      ? `elapsed: ${formatDurationMs(payload.elapsedMs)}`
      : null,
    typeof payload.renderCount === 'number' ? `renders: ${payload.renderCount}` : null,
    typeof payload.publishArtifactCount === 'number'
      ? `publish bundles: ${payload.publishArtifactCount}`
      : null,
    typeof payload.sourceType === 'string' ? `source: ${payload.sourceType}` : null,
    typeof payload.command === 'string'
      ? `command: ${payload.command} ${Array.isArray(payload.args) ? payload.args.join(' ') : ''}`.trim()
      : null,
  ].filter(Boolean);

  if (detailParts.length > 0) {
    return detailParts.join('\n');
  }

  const withoutJobId = Object.fromEntries(
    Object.entries(payload).filter(([key]) => key !== 'jobId'),
  );

  return Object.keys(withoutJobId).length > 0 ? JSON.stringify(withoutJobId, null, 2) : '';
}

export function formatTimestamp(ts: string): string {
  const parsed = Date.parse(ts);
  if (Number.isNaN(parsed)) return ts;
  return new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(parsed);
}

export function levelTone(level: ShipcutMonitorEntry['level']): string {
  switch (level) {
    case 'error':
      return 'border-danger/30 bg-danger/10 text-red-200';
    case 'warn':
      return 'border-warning/30 bg-warning/10 text-amber-200';
    case 'debug':
      return 'border-line bg-tertiary text-secondary';
    default:
      return 'border-line bg-tertiary text-secondary';
  }
}

export function mergeMonitorEntries(
  current: ShipcutMonitorEntry[],
  incoming: ShipcutMonitorEntry[],
  limit = MONITOR_LIMIT,
): ShipcutMonitorEntry[] {
  const merged = new Map<string, ShipcutMonitorEntry>();

  for (const entry of current) {
    merged.set(entry.id, entry);
  }

  for (const entry of incoming) {
    merged.set(entry.id, entry);
  }

  return [...merged.values()].sort((left, right) => left.ts.localeCompare(right.ts)).slice(-limit);
}

export function buildTimeline(job: ShipcutJob): TimelineStep[] {
  const activeIndex =
    job.stage === 'failed'
      ? STAGE_ORDER.length - 1
      : STAGE_ORDER.indexOf(job.stage as (typeof STAGE_ORDER)[number]);

  return STAGE_ORDER.map((stage, index) => {
    const state: TimelineState =
      job.stage === 'failed'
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

    return {
      key: stage,
      label: STAGE_LABELS[stage],
      state,
    };
  });
}

export function countAttentionItems(jobs: ShipcutJob[]): number {
  return jobs.reduce((count, job) => {
    const failureCount = job.stage === 'failed' ? 1 : 0;
    const attentionCount = job.activity.filter((entry) => entry.kind === 'attention').length;
    return count + failureCount + attentionCount;
  }, 0);
}
