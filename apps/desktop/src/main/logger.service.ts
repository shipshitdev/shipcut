import { appendFileSync, closeSync, mkdirSync, openSync } from 'node:fs';
import path from 'node:path';
import log from 'electron-log/main';
import type { ShipcutDiagnosticsEvent, ShipcutDiagnosticsSink } from '@shipcut/shared';

const LOGS_DIR = path.join(process.env.HOME ?? process.cwd(), '.shipcut', 'logs');
const EVENTS_LOG_PATH = path.join(LOGS_DIR, 'events.log');

log.initialize();
log.transports.file.level = 'debug';
log.transports.console.level = 'info';

try {
  mkdirSync(LOGS_DIR, { recursive: true });
  closeSync(openSync(EVENTS_LOG_PATH, 'a'));
} catch (error) {
  log.warn('[events.log] init failed:', error);
}

export default log;

export function logEvent(type: string, payload: Record<string, unknown> = {}): void {
  try {
    mkdirSync(LOGS_DIR, { recursive: true });
    appendFileSync(
      EVENTS_LOG_PATH,
      `${JSON.stringify({
        ts: new Date().toISOString(),
        type,
        ...payload,
      })}\n`,
      'utf8',
    );
  } catch (error) {
    log.warn('[events.log] write failed:', error);
  }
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

  logEvent(event.type, payload);
};
