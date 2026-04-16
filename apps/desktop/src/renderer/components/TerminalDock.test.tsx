// @vitest-environment jsdom

import type { ShipcutJob, ShipcutMonitorEntry } from '@shipcut/shared';
import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TerminalDock } from './TerminalDock';

const writeText = vi.fn(async () => undefined);

function makeJob(
  id: string,
  title: string,
  stage: ShipcutJob['stage'] = 'completed',
): ShipcutJob {
  return {
    id,
    createdAt: '2026-04-16T17:00:00.000Z',
    updatedAt: '2026-04-16T17:00:00.000Z',
    stage,
    queueState: stage === 'failed' ? 'paused' : 'idle',
    source: { type: 'youtube', url: `https://youtube.com/watch?v=${id}` },
    title,
    workspaceDir: `/tmp/${id}`,
    sections: [],
    highlights: [],
    shortsPlans: [],
    renders: [],
    publishArtifacts: [],
    activity: [],
  };
}

function makeEntry(overrides: Partial<ShipcutMonitorEntry> = {}): ShipcutMonitorEntry {
  return {
    id: 'entry-1',
    ts: '2026-04-16T17:00:00.000Z',
    type: 'pipeline.started',
    level: 'info',
    jobId: 'job-1',
    payload: { stage: 'ingest' },
    ...overrides,
  };
}

function mockShipcut(entries: ShipcutMonitorEntry[]) {
  const invoke = vi.fn(
    async (channel: string) => {
      if (channel === 'monitor:get') {
        return entries;
      }
      return null;
    },
  );
  const onMonitorEntry = vi.fn(() => () => {});

  Object.assign(window, {
    shipcut: {
      invoke,
      onMonitorEntry,
      onTerminalData: () => () => {},
      onTerminalExit: () => () => {},
    },
  });

  return { invoke, onMonitorEntry };
}

function renderDock({
  entries = [],
  jobs = [makeJob('job-1', 'Clip One')],
  activeJobId = jobs[0]?.id ?? null,
  tabOverride = null,
  tabOverrideToken = 0,
}: {
  entries?: ShipcutMonitorEntry[];
  jobs?: ShipcutJob[];
  activeJobId?: string | null;
  tabOverride?: 'events' | 'problems' | 'output' | 'debug' | null;
  tabOverrideToken?: number;
} = {}) {
  const shipcut = mockShipcut(entries);
  const onRetryJob = vi.fn(async () => undefined);
  const onSelectJob = vi.fn();

  const view = render(
    <TerminalDock
      jobs={jobs}
      activeJobId={activeJobId}
      collapsed={false}
      height={420}
      onClose={vi.fn()}
      onCollapse={vi.fn()}
      onExpand={vi.fn()}
      onRetryJob={onRetryJob}
      onSelectJob={onSelectJob}
      retryingJobId={null}
      tabOverride={tabOverride}
      tabOverrideToken={tabOverrideToken}
      onResizeMouseDown={vi.fn()}
    />,
  );

  return { ...view, ...shipcut, onRetryJob, onSelectJob };
}

beforeAll(() => {
  Object.defineProperty(globalThis, 'ResizeObserver', {
    configurable: true,
    value: class ResizeObserver {
      disconnect() {}
      observe() {}
      unobserve() {}
    },
  });

  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn(),
  });

  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('TerminalDock interactions', () => {
  it('switches the source scope through the source picker', async () => {
    renderDock({
      jobs: [makeJob('job-1', 'Clip One', 'analysis'), makeJob('job-2', 'Clip Two', 'failed')],
      activeJobId: 'job-1',
    });

    expect(screen.getByRole('button', { name: /clip one/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /clip one/i }));
    await screen.findByPlaceholderText('Filter sources by title or stage...');

    fireEvent.click(screen.getByText('Clip Two'));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /clip two/i })).toBeTruthy();
    });
  });

  it('retries a failed source from the problems tab', async () => {
    const failedJob = makeJob('job-1', 'Clip One', 'failed');
    const { onRetryJob } = renderDock({
      jobs: [failedJob],
      entries: [
        makeEntry({
          type: 'pipeline.failed',
          level: 'error',
          payload: { error: 'render failed' },
        }),
      ],
      tabOverride: 'problems',
      tabOverrideToken: 1,
    });

    const retryButton = await screen.findByRole('button', { name: 'Retry' });
    fireEvent.click(retryButton);

    await waitFor(() => {
      expect(onRetryJob).toHaveBeenCalledWith('job-1');
    });
  });

  it('switches visible feed content when the tab override changes', async () => {
    const jobs = [makeJob('job-1', 'Clip One', 'analysis')];
    const entries = [
      makeEntry({
        id: 'entry-event',
        type: 'pipeline.started',
        level: 'info',
        payload: { stage: 'analysis' },
      }),
      makeEntry({
        id: 'entry-output',
        ts: '2026-04-16T17:00:01.000Z',
        type: 'command.output',
        level: 'debug',
        payload: { text: 'ffmpeg output' },
      }),
    ];

    const view = renderDock({
      jobs,
      entries,
      tabOverride: 'output',
      tabOverrideToken: 1,
    });

    await screen.findByText('ffmpeg output');
    expect(screen.queryByText('Pipeline started')).toBeNull();

    view.rerender(
      <TerminalDock
        jobs={jobs}
        activeJobId="job-1"
        collapsed={false}
        height={420}
        onClose={vi.fn()}
        onCollapse={vi.fn()}
        onExpand={vi.fn()}
        onRetryJob={vi.fn(async () => undefined)}
        onSelectJob={vi.fn()}
        retryingJobId={null}
        tabOverride="events"
        tabOverrideToken={2}
        onResizeMouseDown={vi.fn()}
      />,
    );

    await screen.findByText('Pipeline started');
    expect(screen.queryByText('ffmpeg output')).toBeNull();
  });
});
