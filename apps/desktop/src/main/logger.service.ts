import {
  appendFileSync,
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
} from 'node:fs';
import path from 'node:path';
import type {
  ShipcutDiagnosticsEvent,
  ShipcutDiagnosticsLevel,
  ShipcutDiagnosticsSink,
  ShipcutMonitorEntry,
} from '@shipcut/shared';
import log from 'electron-log/main';

const LOGS_DIR = path.join(process.env.HOME ?? process.cwd(), '.shipcut', 'logs');
const EVENTS_LOG_PATH = path.join(LOGS_DIR, 'events.log');
const MAX_MONITOR_ENTRIES = 2_000;
const MAX_ROTATED_EVENT_LOG_FILES = 5;
const MAX_EVENTS_LOG_BYTES = Number(process.env.SHIPCUT_EVENTS_LOG_MAX_BYTES ?? 5 * 1024 * 1024);
const monitorEntries: ShipcutMonitorEntry[] = [];
const monitorSubscribers = new Set<(entry: ShipcutMonitorEntry) => void>();

log.initialize();
log.transports.file.level = 'debug';
log.transports.console.level = 'info';

export default log;

function rotatedEventsLogPath(index: number): string {
  return `${EVENTS_LOG_PATH}.${index}`;
}

function rotateEventsLogIfNeeded(): void {
  try {
    if (!existsSync(EVENTS_LOG_PATH)) return;
    if (statSync(EVENTS_LOG_PATH).size < MAX_EVENTS_LOG_BYTES) return;

    const oldestPath = rotatedEventsLogPath(MAX_ROTATED_EVENT_LOG_FILES);
    if (existsSync(oldestPath)) {
      unlinkSync(oldestPath);
    }

    for (let index = MAX_ROTATED_EVENT_LOG_FILES - 1; index >= 1; index -= 1) {
      const currentPath = rotatedEventsLogPath(index);
      if (!existsSync(currentPath)) continue;
      renameSync(currentPath, rotatedEventsLogPath(index + 1));
    }

    renameSync(EVENTS_LOG_PATH, rotatedEventsLogPath(1));
  } catch (error) {
    log.warn('[events.log] rotation failed:', error);
  }
}

function ensureEventsLogReady(): void {
  try {
    mkdirSync(LOGS_DIR, { recursive: true });
    rotateEventsLogIfNeeded();
    closeSync(openSync(EVENTS_LOG_PATH, 'a'));
  } catch (error) {
    log.warn('[events.log] init failed:', error);
  }
}

function readJobId(payload: Record<string, unknown>): string | undefined {
  return typeof payload.jobId === 'string' ? payload.jobId : undefined;
}

function appendMonitorEntry(
  type: string,
  payload: Record<string, unknown>,
  level: ShipcutDiagnosticsLevel,
  ts: string,
): void {
  const entry: ShipcutMonitorEntry = {
    id: crypto.randomUUID(),
    ts,
    type,
    level,
    jobId: readJobId(payload),
    payload,
  };

  monitorEntries.push(entry);

  if (monitorEntries.length > MAX_MONITOR_ENTRIES) {
    monitorEntries.splice(0, monitorEntries.length - MAX_MONITOR_ENTRIES);
  }

  for (const subscriber of monitorSubscribers) {
    try {
      subscriber(entry);
    } catch (error) {
      log.warn('[monitor] subscriber failed:', error);
    }
  }
}

function hydrateMonitorEntriesFromLog(): void {
  try {
    const raw = readFileSync(EVENTS_LOG_PATH, 'utf8').trim();
    if (!raw) return;

    const lines = raw.split('\n').slice(-MAX_MONITOR_ENTRIES);
    for (const line of lines) {
      try {
        const parsed = JSON.parse(line) as {
          ts?: string;
          level?: ShipcutDiagnosticsLevel;
          type?: string;
          [key: string]: unknown;
        };

        if (!parsed.ts || !parsed.type) continue;
        const { ts, type, level, ...payload } = parsed;
        appendMonitorEntry(type, payload, level ?? 'info', ts);
      } catch {}
    }
  } catch (error) {
    log.warn('[events.log] hydrate failed:', error);
  }
}

export function getMonitorEntries(limit = 500): ShipcutMonitorEntry[] {
  if (limit <= 0) return [];
  return monitorEntries.slice(-limit);
}

export function subscribeMonitorEntries(
  listener: (entry: ShipcutMonitorEntry) => void,
): () => void {
  monitorSubscribers.add(listener);
  return () => {
    monitorSubscribers.delete(listener);
  };
}

export function logEvent(
  type: string,
  payload: Record<string, unknown> = {},
  level: ShipcutDiagnosticsLevel = 'info',
): void {
  const ts = new Date().toISOString();

  try {
    mkdirSync(LOGS_DIR, { recursive: true });
    rotateEventsLogIfNeeded();
    appendFileSync(
      EVENTS_LOG_PATH,
      `${JSON.stringify({
        ts,
        level,
        type,
        ...payload,
      })}\n`,
      'utf8',
    );
    rotateEventsLogIfNeeded();
  } catch (error) {
    log.warn('[events.log] write failed:', error);
  }

  appendMonitorEntry(type, payload, level, ts);
}

export function logProcessOutput(type: string, data: string): void {
  log.debug(`[output:${type}] ${Buffer.byteLength(data, 'utf8')} bytes`);
}

export const shipcutDiagnostics: ShipcutDiagnosticsSink = (event: ShipcutDiagnosticsEvent) => {
  const payload = event.payload ?? {};

  switch (event.level) {
    case 'debug':
      log.debug(`[diag] ${event.type}`, payload);
      break;
    case 'warn':
      log.warn(`[diag] ${event.type}`, payload);
      break;
    case 'error':
      log.error(`[diag] ${event.type}`, payload);
      break;
    default:
      log.info(`[diag] ${event.type}`, payload);
      break;
  }

  logEvent(event.type, payload, event.level ?? 'info');
};

ensureEventsLogReady();
hydrateMonitorEntriesFromLog();
