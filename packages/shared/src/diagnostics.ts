export type ShipcutDiagnosticsLevel = 'debug' | 'info' | 'warn' | 'error';

export type ShipcutDiagnosticsEvent = {
  type: string;
  level?: ShipcutDiagnosticsLevel;
  payload?: Record<string, unknown>;
};

export type ShipcutDiagnosticsSink = (event: ShipcutDiagnosticsEvent) => void;

export function emitDiagnostic(
  diagnostics: ShipcutDiagnosticsSink | undefined,
  event: ShipcutDiagnosticsEvent,
): void {
  diagnostics?.(event);
}

export function truncateDiagnosticText(value: string, maxLength = 4000): string {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength)}… [truncated ${value.length - maxLength} chars]`;
}

export function shouldPersistMonitorHistory(
  type: string,
  level: ShipcutDiagnosticsLevel,
): boolean {
  if (type === 'command.output') return false;
  if (type.startsWith('ipc.')) return false;
  if (level === 'debug') return false;
  return true;
}

type PersistedMonitorPayloadOptions = {
  maxArrayItems?: number;
  maxDepth?: number;
  maxJsonLength?: number;
  maxObjectKeys?: number;
  maxStringLength?: number;
};

const DEFAULT_PERSISTED_MONITOR_PAYLOAD_OPTIONS = {
  maxArrayItems: 24,
  maxDepth: 6,
  maxJsonLength: 24_000,
  maxObjectKeys: 32,
  maxStringLength: 2_000,
} satisfies Required<PersistedMonitorPayloadOptions>;

function sanitizePersistedMonitorValue(
  value: unknown,
  depth: number,
  options: Required<PersistedMonitorPayloadOptions>,
): unknown {
  if (typeof value === 'string') {
    return truncateDiagnosticText(value, options.maxStringLength);
  }

  if (
    value == null ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }

  if (depth >= options.maxDepth) {
    return '[truncated depth]';
  }

  if (Array.isArray(value)) {
    const visible = value.slice(0, options.maxArrayItems).map((item) =>
      sanitizePersistedMonitorValue(item, depth + 1, options),
    );
    if (value.length > options.maxArrayItems) {
      visible.push(`[truncated ${value.length - options.maxArrayItems} items]`);
    }
    return visible;
  }

  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    const nextEntries = entries
      .slice(0, options.maxObjectKeys)
      .map(([key, nestedValue]) => [
        key,
        sanitizePersistedMonitorValue(nestedValue, depth + 1, options),
      ]);

    if (entries.length > options.maxObjectKeys) {
      nextEntries.push([
        '__truncatedKeys',
        `[truncated ${entries.length - options.maxObjectKeys} keys]`,
      ]);
    }

    return Object.fromEntries(nextEntries);
  }

  return String(value);
}

export function sanitizePersistedMonitorPayload(
  payload: Record<string, unknown>,
  overrides: PersistedMonitorPayloadOptions = {},
): Record<string, unknown> {
  const options = {
    ...DEFAULT_PERSISTED_MONITOR_PAYLOAD_OPTIONS,
    ...overrides,
  };

  const sanitized = sanitizePersistedMonitorValue(payload, 0, options) as Record<string, unknown>;
  const serialized = JSON.stringify(sanitized);
  if (serialized.length <= options.maxJsonLength) {
    return sanitized;
  }

  return {
    __truncatedPayload: true,
    preview: truncateDiagnosticText(serialized, options.maxJsonLength),
  };
}

export function diagnosticErrorPayload(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    return {
      error: error.message,
      errorName: error.name,
      errorStack: error.stack ? truncateDiagnosticText(error.stack, 8000) : undefined,
    };
  }

  return {
    error: typeof error === 'string' ? error : JSON.stringify(error),
  };
}
