import { describe, expect, it } from 'vitest';
import {
  sanitizePersistedMonitorPayload,
  shouldPersistMonitorHistory,
  truncateDiagnosticText,
} from './diagnostics';

describe('diagnostics helpers', () => {
  it('keeps monitor history focused on events and problems', () => {
    expect(shouldPersistMonitorHistory('pipeline.started', 'info')).toBe(true);
    expect(shouldPersistMonitorHistory('pipeline.failed', 'error')).toBe(true);
    expect(shouldPersistMonitorHistory('command.output', 'debug')).toBe(false);
    expect(shouldPersistMonitorHistory('ipc.completed', 'info')).toBe(false);
    expect(shouldPersistMonitorHistory('command.started', 'debug')).toBe(false);
  });

  it('truncates long diagnostic text without touching short values', () => {
    expect(truncateDiagnosticText('short', 10)).toBe('short');
    expect(truncateDiagnosticText('abcdefghijklmnop', 8)).toContain('[truncated');
  });

  it('sanitizes persisted payloads so large strings and collections stay bounded', () => {
    const payload = sanitizePersistedMonitorPayload(
      {
        error: 'x'.repeat(64),
        nested: {
          values: Array.from({ length: 5 }, (_, index) => ({ index, text: 'y'.repeat(32) })),
        },
      },
      {
        maxArrayItems: 2,
        maxJsonLength: 2_000,
        maxObjectKeys: 4,
        maxStringLength: 12,
      },
    );

    expect(String(payload.error)).toContain('[truncated');
    expect(Array.isArray((payload.nested as { values: unknown[] }).values)).toBe(true);
    expect(((payload.nested as { values: unknown[] }).values).at(-1)).toBe('[truncated 3 items]');
  });
});
