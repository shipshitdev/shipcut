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
