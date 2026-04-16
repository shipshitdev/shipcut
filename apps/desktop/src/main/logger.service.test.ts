import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('electron-log/main', () => ({
  default: {
    initialize: vi.fn(),
    transports: {
      file: { level: 'info' },
      console: { level: 'info' },
    },
    warn: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  },
}));

const tempHomes: string[] = [];
const originalHome = process.env.HOME;
const originalEventsLogMaxBytes = process.env.SHIPCUT_EVENTS_LOG_MAX_BYTES;

function createTempHome(): string {
  const tempRoot = path.resolve(import.meta.dirname, '../../../../tmp/tests/desktop');
  fs.mkdirSync(tempRoot, { recursive: true });
  return fs.mkdtempSync(path.join(tempRoot, 'shipcut-logger-home-'));
}

afterEach(() => {
  if (typeof originalHome === 'string') {
    process.env.HOME = originalHome;
  } else {
    delete process.env.HOME;
  }
  if (typeof originalEventsLogMaxBytes === 'string') {
    process.env.SHIPCUT_EVENTS_LOG_MAX_BYTES = originalEventsLogMaxBytes;
  } else {
    delete process.env.SHIPCUT_EVENTS_LOG_MAX_BYTES;
  }
  vi.resetModules();

  for (const home of tempHomes.splice(0)) {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

describe('logger.service monitor store', () => {
  it('hydrates monitor entries from events.log on import', async () => {
    const home = createTempHome();
    tempHomes.push(home);
    process.env.HOME = home;

    const logsDir = path.join(home, '.shipcut', 'logs');
    fs.mkdirSync(logsDir, { recursive: true });
    fs.writeFileSync(
      path.join(logsDir, 'events.log'),
      `${JSON.stringify({
        ts: '2026-04-16T18:00:00.000Z',
        level: 'info',
        type: 'pipeline.started',
        jobId: 'job-1',
        stage: 'transcript',
      })}\n`,
      'utf8',
    );

    const logger = await import('./logger.service');
    const entries = logger.getMonitorEntries(10);

    expect(entries).toHaveLength(1);
    expect(entries[0]?.type).toBe('pipeline.started');
    expect(entries[0]?.jobId).toBe('job-1');
  });

  it('records new monitor events with extracted job ids', async () => {
    const home = createTempHome();
    tempHomes.push(home);
    process.env.HOME = home;

    const logger = await import('./logger.service');
    logger.logEvent('job.finished', { jobId: 'job-9', stage: 'completed' }, 'info');

    const entries = logger.getMonitorEntries(1);
    expect(entries[0]?.type).toBe('job.finished');
    expect(entries[0]?.jobId).toBe('job-9');
    expect(entries[0]?.payload.stage).toBe('completed');
  });

  it('pushes new monitor entries to subscribers', async () => {
    const home = createTempHome();
    tempHomes.push(home);
    process.env.HOME = home;

    const logger = await import('./logger.service');
    const received: string[] = [];
    const unsubscribe = logger.subscribeMonitorEntries((entry) => {
      received.push(entry.type);
    });

    logger.logEvent('pipeline.failed', { jobId: 'job-3' }, 'error');
    unsubscribe();
    logger.logEvent('pipeline.completed', { jobId: 'job-3' }, 'info');

    expect(received).toEqual(['pipeline.failed']);
  });

  it('rotates oversized events.log files on startup and keeps a fresh live log', async () => {
    const home = createTempHome();
    tempHomes.push(home);
    process.env.HOME = home;
    process.env.SHIPCUT_EVENTS_LOG_MAX_BYTES = '32';

    const logsDir = path.join(home, '.shipcut', 'logs');
    fs.mkdirSync(logsDir, { recursive: true });
    fs.writeFileSync(path.join(logsDir, 'events.log'), 'x'.repeat(64), 'utf8');

    await import('./logger.service');

    expect(fs.existsSync(path.join(logsDir, 'events.log.1'))).toBe(true);
    expect(fs.existsSync(path.join(logsDir, 'events.log'))).toBe(true);
    expect(fs.readFileSync(path.join(logsDir, 'events.log'), 'utf8')).toBe('');
  });
});
