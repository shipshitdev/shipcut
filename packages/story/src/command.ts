import { spawn } from 'node:child_process';
import {
  diagnosticErrorPayload,
  emitDiagnostic,
  truncateDiagnosticText,
  type ShipcutDiagnosticsSink,
} from '@shipcut/shared';

export type RunCommandOptions = {
  signal?: AbortSignal;
  onSpawn?: (pid: number) => void;
};

export function runCommand(
  command: string,
  args: string[],
  cwd?: string,
  diagnostics?: ShipcutDiagnosticsSink,
  stdin?: string,
  options?: RunCommandOptions,
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const startedAt = Date.now();
    const proc = spawn(command, args, {
      cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
      signal: options?.signal,
    });

    let stdout = '';
    let stderr = '';
    let settled = false;

    emitDiagnostic(diagnostics, {
      type: 'command.started',
      level: 'debug',
      payload: {
        command,
        args,
        cwd,
      },
    });

    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      reject(error);
    };

    const succeed = (result: { stdout: string; stderr: string }) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    proc.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });

    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    proc.on('error', (error) => {
      emitDiagnostic(diagnostics, {
        type: 'command.spawn_failed',
        level: 'error',
        payload: {
          command,
          args,
          cwd,
          elapsedMs: Date.now() - startedAt,
          ...diagnosticErrorPayload(error),
        },
      });
      fail(error);
    });

    if (typeof proc.pid === 'number') {
      options?.onSpawn?.(proc.pid);
    }

    proc.on('close', (code) => {
      if (settled) return;

      const elapsedMs = Date.now() - startedAt;
      if (code === 0) {
        emitDiagnostic(diagnostics, {
          type: 'command.completed',
          level: 'debug',
          payload: {
            command,
            args,
            cwd,
            exitCode: code,
            elapsedMs,
            stdoutBytes: Buffer.byteLength(stdout, 'utf8'),
            stderrBytes: Buffer.byteLength(stderr, 'utf8'),
          },
        });
        succeed({ stdout, stderr });
        return;
      }

      const error = new Error(
        [`${command} ${args.join(' ')}`, stderr.trim(), stdout.trim()]
          .filter(Boolean)
          .join('\n'),
      );

      emitDiagnostic(diagnostics, {
        type: 'command.failed',
        level: 'error',
        payload: {
          command,
          args,
          cwd,
          exitCode: code,
          elapsedMs,
          stdoutBytes: Buffer.byteLength(stdout, 'utf8'),
          stderrBytes: Buffer.byteLength(stderr, 'utf8'),
          stdoutTail: stdout ? truncateDiagnosticText(stdout, 2000) : undefined,
          stderrTail: stderr ? truncateDiagnosticText(stderr, 2000) : undefined,
          ...diagnosticErrorPayload(error),
        },
      });

      fail(error);
    });

    if (stdin) {
      proc.stdin.write(stdin);
    }
    proc.stdin.end();
  });
}
