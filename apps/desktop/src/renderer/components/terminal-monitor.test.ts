import type { ShipcutJob, ShipcutMonitorEntry } from '@shipcut/shared';
import { describe, expect, it } from 'vitest';
import {
  buildTimeline,
  countAttentionItems,
  formatEntryBody,
  formatTimestamp,
  levelTone,
  matchesTab,
  mergeMonitorEntries,
  sourceLabel,
  summarizeEntry,
} from './terminal-monitor';

function makeEntry(overrides: Partial<ShipcutMonitorEntry> = {}): ShipcutMonitorEntry {
  return {
    id: 'entry-1',
    ts: '2026-04-16T17:00:00.000Z',
    type: 'pipeline.started',
    level: 'info',
    jobId: 'job-1',
    payload: {},
    ...overrides,
  };
}

function makeJob(source: ShipcutJob['source']): ShipcutJob {
  return {
    id: 'job-1',
    createdAt: '2026-04-16T17:00:00.000Z',
    updatedAt: '2026-04-16T17:00:00.000Z',
    stage: 'transcript',
    queueState: 'idle',
    source,
    title: 'Founder Story',
    workspaceDir: '/repo/tmp/job-1',
    sections: [],
    highlights: [],
    shortsPlans: [],
    renders: [],
    publishArtifacts: [],
    activity: [],
  };
}

describe('terminal-monitor helpers', () => {
  it('classifies output, problems, debug, and events into tabs', () => {
    expect(matchesTab(makeEntry({ type: 'command.output', level: 'debug' }), 'output')).toBe(true);
    expect(matchesTab(makeEntry({ type: 'pipeline.failed', level: 'error' }), 'problems')).toBe(
      true,
    );
    expect(matchesTab(makeEntry({ type: 'command.started', level: 'debug' }), 'debug')).toBe(true);
    expect(matchesTab(makeEntry({ type: 'pipeline.started', level: 'info' }), 'events')).toBe(true);
  });

  it('summarizes common monitor entries into readable labels', () => {
    expect(summarizeEntry(makeEntry({ type: 'pipeline.render_shorts.completed' }))).toBe(
      'Render Shorts completed',
    );
    expect(
      summarizeEntry(
        makeEntry({
          type: 'command.output',
          payload: { command: '/usr/bin/ffmpeg', stream: 'stderr' },
        }),
      ),
    ).toBe('stderr · ffmpeg');
  });

  it('formats output and problem bodies from payload details', () => {
    expect(
      formatEntryBody(
        makeEntry({
          type: 'command.output',
          payload: { text: 'frame=1 fps=2' },
        }),
      ),
    ).toBe('frame=1 fps=2');

    expect(
      formatEntryBody(
        makeEntry({
          type: 'command.failed',
          level: 'error',
          payload: { error: 'boom', stderrTail: 'stderr tail' },
        }),
      ),
    ).toContain('boom');
  });

  it('labels youtube and file sources correctly', () => {
    expect(sourceLabel(makeJob({ type: 'youtube', url: 'https://youtube.com/watch?v=abc' }))).toBe(
      'Founder Story',
    );
    expect(sourceLabel(makeJob({ type: 'file', filePath: '/repo/tmp/input.mov' }))).toBe(
      'Founder Story',
    );
  });

  it('returns stable timestamp and tone formatting', () => {
    expect(typeof formatTimestamp('2026-04-16T17:00:00.000Z')).toBe('string');
    expect(levelTone('error')).toContain('danger');
    expect(levelTone('debug')).toContain('tertiary');
  });

  it('merges monitor entries without duplicating ids and keeps newest window', () => {
    const merged = mergeMonitorEntries(
      [makeEntry({ id: 'entry-1', ts: '2026-04-16T17:00:00.000Z' })],
      [
        makeEntry({
          id: 'entry-1',
          ts: '2026-04-16T17:00:00.000Z',
          payload: { stage: 'analysis' },
        }),
        makeEntry({ id: 'entry-2', ts: '2026-04-16T17:00:01.000Z' }),
      ],
      10,
    );

    expect(merged).toHaveLength(2);
    expect(merged[0]?.payload.stage).toBe('analysis');
    expect(merged[1]?.id).toBe('entry-2');
  });

  it('builds a compact timeline from the job stage', () => {
    const timeline = buildTimeline({
      ...makeJob({ type: 'youtube', url: 'https://youtube.com/watch?v=abc' }),
      stage: 'render_shorts',
    });

    expect(timeline.find((step) => step.key === 'analysis')?.state).toBe('done');
    expect(timeline.find((step) => step.key === 'render_shorts')?.state).toBe('active');
    expect(timeline.find((step) => step.key === 'publish')?.state).toBe('pending');
  });

  it('counts failed and attention items for badge/summary state', () => {
    const failedJob = {
      ...makeJob({ type: 'file', filePath: '/repo/tmp/input.mov' }),
      stage: 'failed' as const,
      activity: [
        {
          id: 'a-1',
          kind: 'attention' as const,
          title: 'Needs manual publish',
          createdAt: '2026-04-16T17:00:00.000Z',
        },
      ],
    };
    const completedJob = makeJob({ type: 'youtube', url: 'https://youtube.com/watch?v=abc' });

    expect(countAttentionItems([failedJob, completedJob])).toBe(2);
  });
});
