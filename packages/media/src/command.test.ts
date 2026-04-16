import { describe, expect, it } from 'vitest';
import type { ShipcutDiagnosticsEvent } from '@shipcut/shared';
import { runCommand } from './command';

describe('runCommand', () => {
  it('emits output diagnostics for stdout and stderr', async () => {
    const diagnostics: ShipcutDiagnosticsEvent[] = [];

    const result = await runCommand(
      process.execPath,
      ['-e', 'process.stdout.write("hello"); process.stderr.write("warn");'],
      undefined,
      (event) => diagnostics.push(event),
    );

    expect(result.stdout).toBe('hello');
    expect(result.stderr).toBe('warn');
    expect(diagnostics.map((event) => event.type)).toEqual([
      'command.started',
      'command.output',
      'command.output',
      'command.completed',
    ]);
    expect(diagnostics[1]?.payload?.stream).toBe('stdout');
    expect(diagnostics[2]?.payload?.stream).toBe('stderr');
  });

  it('emits failed diagnostics when the command exits non-zero', async () => {
    const diagnostics: ShipcutDiagnosticsEvent[] = [];

    await expect(
      runCommand(
        process.execPath,
        ['-e', 'process.stderr.write("boom"); process.exit(2);'],
        undefined,
        (event) => diagnostics.push(event),
      ),
    ).rejects.toThrow();

    expect(diagnostics.at(-1)?.type).toBe('command.failed');
    expect(diagnostics.at(-1)?.level).toBe('error');
  });
});
