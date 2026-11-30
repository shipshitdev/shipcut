import { type ChildProcessWithoutNullStreams, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { getDatabase, type JobStore } from '@shipcut/db';
import {
  type DesktopInvokeMap,
  diagnosticErrorPayload,
  type ShipcutCliStatus,
  type ShipcutMonitorEntry,
  type ShipcutSkill,
  shouldPersistMonitorHistory,
  type TerminalExitEvent,
  type TerminalSessionInfo,
} from '@shipcut/shared';
import { fetchYoutubeMetadata } from '@shipcut/transcript';
import {
  app,
  BrowserWindow,
  dialog,
  type IpcMainInvokeEvent,
  ipcMain,
  Menu,
  shell,
} from 'electron';
import { DesktopJobQueue } from './job-queue';
import log, {
  logEvent,
  logProcessOutput,
  shipcutDiagnostics,
  subscribeMonitorEntries,
} from './logger.service';

process.on('uncaughtException', (error) => {
  log.error('[main] uncaught exception:', error);
  logEvent('main.uncaught_exception', diagnosticErrorPayload(error));
});

process.on('unhandledRejection', (reason) => {
  log.error('[main] unhandled rejection:', reason);
  logEvent('main.unhandled_rejection', diagnosticErrorPayload(reason));
});

app.setName('ShipCut');

const DIST = path.join(__dirname, '..');
const RENDERER_URL = process.env.VITE_DEV_SERVER_URL;
const RENDERER_HTML = path.join(DIST, 'index.html');
let mainWindow: BrowserWindow | null = null;

type TerminalSessionRecord = {
  info: TerminalSessionInfo;
  process: ChildProcessWithoutNullStreams;
};

const terminalSessions = new Map<string, TerminalSessionRecord>();

function repoRoot(): string {
  return path.resolve(__dirname, '..', '..', '..', '..');
}

function dataDir(): string {
  return path.join(app.getPath('userData'), 'data');
}

function cliLauncherTargetPath(): string {
  return path.join(repoRoot(), 'apps', 'cli', 'src', 'index.ts');
}

function writablePathDir(): string | null {
  const entries = (process.env.PATH ?? '')
    .split(path.delimiter)
    .map((entry) => entry.trim())
    .filter(Boolean);

  for (const entry of entries) {
    try {
      if (!fs.existsSync(entry)) continue;
      fs.accessSync(entry, fs.constants.W_OK);
      return entry;
    } catch {}
  }

  return null;
}

function preferredCliInstallDir(): string {
  const localBin = path.join(process.env.HOME ?? app.getPath('home'), '.local', 'bin');
  const pathEntries = (process.env.PATH ?? '')
    .split(path.delimiter)
    .map((entry) => entry.trim())
    .filter(Boolean);

  if (pathEntries.includes(localBin)) {
    return localBin;
  }

  return writablePathDir() ?? localBin;
}

function installDirInPath(installDir: string): boolean {
  return (process.env.PATH ?? '')
    .split(path.delimiter)
    .map((entry) => entry.trim())
    .includes(installDir);
}

function resolveCommandPath(commandName: string): string | null {
  const entries = (process.env.PATH ?? '')
    .split(path.delimiter)
    .map((entry) => entry.trim())
    .filter(Boolean);

  for (const entry of entries) {
    const candidate = path.join(entry, commandName);
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  return null;
}

function readCliStatus(): ShipcutCliStatus {
  const installDir = preferredCliInstallDir();
  const launcherPath = path.join(installDir, 'shipcut');
  const launcherTargetPath = cliLauncherTargetPath();

  return {
    installed: fs.existsSync(launcherPath),
    launcherPath,
    installDir,
    installDirInPath: installDirInPath(installDir),
    launcherTargetPath,
    bunPath: resolveCommandPath('bun'),
    resolvedCommandPath: resolveCommandPath('shipcut'),
  };
}

function installCliLauncher(): ShipcutCliStatus {
  const installDir = preferredCliInstallDir();
  const launcherPath = path.join(installDir, 'shipcut');
  const launcherTargetPath = cliLauncherTargetPath();
  const bunPath = resolveCommandPath('bun');

  fs.mkdirSync(installDir, { recursive: true });

  if (!bunPath) {
    throw new Error('Could not find `bun` on PATH. ShipCut CLI install currently depends on Bun.');
  }

  if (!fs.existsSync(launcherTargetPath)) {
    throw new Error(`CLI source is missing at ${launcherTargetPath}.`);
  }

  const launcher = `#!/bin/sh
exec "${bunPath}" "${launcherTargetPath}" "$@"
`;

  fs.writeFileSync(launcherPath, launcher, 'utf8');
  fs.chmodSync(launcherPath, 0o755);

  return readCliStatus();
}

function listLocalSkills(): ShipcutSkill[] {
  const skillsRoot = path.join(repoRoot(), 'skills');
  if (!fs.existsSync(skillsRoot)) {
    return [];
  }

  return fs
    .readdirSync(skillsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const skillPath = path.join(skillsRoot, entry.name, 'SKILL.md');
      if (!fs.existsSync(skillPath)) {
        return null;
      }

      const raw = fs.readFileSync(skillPath, 'utf8');
      const frontmatterMatch = raw.match(/^---\n([\s\S]*?)\n---/);
      const frontmatter = frontmatterMatch?.[1] ?? '';

      const readField = (field: string): string => {
        const match = frontmatter.match(new RegExp(`^${field}:\\s*(.+)$`, 'm'));
        return match?.[1]?.trim() ?? '';
      };

      const name = readField('name') || entry.name;
      const description = readField('description') || 'No description provided.';
      const phase = readField('phase') || 'unknown';
      const schemaVersion = Number(readField('schemaVersion')) || 1;

      return {
        key: entry.name,
        name,
        description,
        phase,
        schemaVersion,
        path: skillPath,
        content: raw,
        updatedAt: fs.statSync(skillPath).mtime.toISOString(),
      } satisfies ShipcutSkill;
    })
    .filter((skill): skill is ShipcutSkill => skill !== null)
    .sort((left, right) => left.name.localeCompare(right.name));
}

function requireMainWindow(): BrowserWindow {
  if (mainWindow) return mainWindow;
  throw new Error('Main window is not available');
}

function resolveTerminalShell(): string {
  if (process.env.SHELL && fs.existsSync(process.env.SHELL)) return process.env.SHELL;
  if (process.platform === 'win32') return 'powershell.exe';
  if (fs.existsSync('/bin/zsh')) return '/bin/zsh';
  if (fs.existsSync('/bin/bash')) return '/bin/bash';
  return '/bin/zsh';
}

function resolveTerminalCwd(requestedCwd?: string): string {
  if (requestedCwd && fs.existsSync(requestedCwd)) {
    return requestedCwd;
  }
  return dataDir();
}

function emitToRenderer(
  channel: 'monitor:entry' | 'terminal:data' | 'terminal:exit',
  payload: unknown,
): void {
  mainWindow?.webContents.send(channel, payload);
}

function countAttentionItems(jobs: ReturnType<JobStore['listJobs']>): number {
  return jobs.reduce((count, job) => {
    const failureCount = job.stage === 'failed' ? 1 : 0;
    const attentionCount = job.activity.filter((entry) => entry.kind === 'attention').length;
    return count + failureCount + attentionCount;
  }, 0);
}

function refreshDockBadge(store: JobStore): void {
  const count = countAttentionItems(store.listJobs());

  if (process.platform === 'darwin' && app.dock) {
    app.dock.setBadge(count > 0 ? String(count) : '');
    return;
  }

  app.setBadgeCount(count);
}

function summarizeIpcArgs(args: unknown): Record<string, unknown> {
  if (args == null) return { hasArgs: false };
  if (Array.isArray(args)) return { hasArgs: true, argType: 'array', size: args.length };
  if (typeof args === 'object') {
    return {
      hasArgs: true,
      argType: 'object',
      keys: Object.keys(args as Record<string, unknown>).slice(0, 12),
    };
  }
  if (typeof args === 'string') {
    return { hasArgs: true, argType: 'string', length: args.length };
  }
  return { hasArgs: true, argType: typeof args };
}

function registerInvokeHandler<T extends keyof DesktopInvokeMap>(
  channel: T,
  handler: (
    event: IpcMainInvokeEvent,
    args: DesktopInvokeMap[T]['input'],
  ) => DesktopInvokeMap[T]['output'] | Promise<DesktopInvokeMap[T]['output']>,
): void {
  ipcMain.handle(channel, async (event, args) => {
    const startedAt = Date.now();
    try {
      const result = await handler(event, args as DesktopInvokeMap[T]['input']);
      logEvent('ipc.completed', {
        channel,
        elapsedMs: Date.now() - startedAt,
        ...summarizeIpcArgs(args),
      });
      return result;
    } catch (error) {
      log.error(`[ipc:${channel}] failed:`, error);
      logEvent('ipc.failed', {
        channel,
        elapsedMs: Date.now() - startedAt,
        ...summarizeIpcArgs(args),
        ...diagnosticErrorPayload(error),
      });
      throw error;
    }
  });
}

function buildTerminalEnv(): Record<string, string> {
  return Object.fromEntries(
    Object.entries(process.env).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
}

function closeTerminalSession(sessionId: string): void {
  const session = terminalSessions.get(sessionId);
  if (!session) return;
  terminalSessions.delete(sessionId);
  session.process.kill();
  logEvent('terminal.closed', {
    sessionId,
    cwd: session.info.cwd,
  });
}

function spawnTerminalProcess(shell: string, cwd: string): ChildProcessWithoutNullStreams {
  const env = {
    ...buildTerminalEnv(),
    TERM: 'xterm-256color',
  };

  return spawn(shell, ['-l'], {
    cwd,
    env,
    stdio: 'pipe',
  });
}

function isDesktopDevMode(): boolean {
  return Boolean(RENDERER_URL);
}

function createWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1400,
    height: 920,
    minWidth: 1100,
    minHeight: 720,
    backgroundColor: '#050607',
    show: false,
    title: 'ShipCut',
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      preload: path.join(DIST, 'preload', 'index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  window.once('ready-to-show', () => {
    window.show();
  });

  window.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    log.error('[renderer] did-fail-load', { errorCode, errorDescription, validatedURL });
    logEvent('renderer.did_fail_load', {
      errorCode,
      errorDescription,
      validatedURL,
    });
  });

  window.webContents.on('render-process-gone', (_event, details) => {
    log.error('[renderer] render-process-gone', details);
    logEvent('renderer.process_gone', {
      reason: details.reason,
      exitCode: details.exitCode,
    });
  });

  if (RENDERER_URL) {
    window.loadURL(RENDERER_URL);
  } else {
    window.loadFile(RENDERER_HTML);
  }

  if (isDesktopDevMode()) {
    window.webContents.once('did-finish-load', () => {
      window.webContents.openDevTools({ mode: 'detach' });
    });
  }

  mainWindow = window;
  return window;
}

function registerHandlers(): void {
  const store = getDatabase(dataDir());
  const jobQueue = new DesktopJobQueue(store, repoRoot(), shipcutDiagnostics);
  const prunedMonitorEntries = store.pruneNoisyMonitorEntries();
  const unsubscribeMonitorEntries = subscribeMonitorEntries((entry: ShipcutMonitorEntry) => {
    if (shouldPersistMonitorHistory(entry.type, entry.level)) {
      store.recordMonitorEntry(entry);
    }
    emitToRenderer('monitor:entry', entry);
  });

  if (prunedMonitorEntries > 0) {
    logEvent('monitor.history_pruned', {
      count: prunedMonitorEntries,
      reason: 'drop-output-and-debug-history',
    });
  }
  jobQueue.start();
  refreshDockBadge(store);

  const runJob = (jobId: string, trigger: 'run' | 'retry') => {
    logEvent('job.requested', { jobId, trigger });
    const job = jobQueue.runJob(jobId, trigger);
    refreshDockBadge(store);
    return job;
  };

  registerInvokeHandler('jobs:list', () => store.listJobs());
  registerInvokeHandler('jobs:get', (_event, args) => store.getJob(args.jobId));
  registerInvokeHandler('settings:get', () => store.getSettings());
  registerInvokeHandler('settings:update', (_event, patch) => store.updateSettings(patch));
  registerInvokeHandler('cli:status', () => readCliStatus());
  registerInvokeHandler('cli:install', () => installCliLauncher());
  registerInvokeHandler('skills:list', () => listLocalSkills());
  registerInvokeHandler('skills:write', (_event, args) => {
    const skillsRoot = path.join(repoRoot(), 'skills');
    const skillPath = path.join(skillsRoot, args.key, 'SKILL.md');
    if (!fs.existsSync(skillPath)) {
      throw new Error(`Skill not found: ${args.key}`);
    }

    fs.writeFileSync(skillPath, args.content, 'utf8');
    const updated = listLocalSkills().find((skill) => skill.key === args.key);
    if (!updated) {
      throw new Error(`Failed to reload skill: ${args.key}`);
    }
    return updated;
  });
  registerInvokeHandler('jobs:create', async (_event, source) => {
    if (source.type === 'youtube') {
      const metadata = await fetchYoutubeMetadata(source.url, shipcutDiagnostics);
      const job = store.createJob(source, metadata);
      logEvent('job.created', {
        jobId: job.id,
        sourceType: source.type,
        title: job.title,
      });
      refreshDockBadge(store);
      return job;
    }

    const job = store.createJob(source);
    logEvent('job.created', {
      jobId: job.id,
      sourceType: source.type,
      title: job.title,
    });
    refreshDockBadge(store);
    return job;
  });
  registerInvokeHandler('jobs:run', (_event, args) => runJob(args.jobId, 'run'));
  registerInvokeHandler('jobs:retry', (_event, args) => runJob(args.jobId, 'retry'));
  registerInvokeHandler('jobs:pause', (_event, args) => {
    const job = jobQueue.pauseJob(args.jobId);
    refreshDockBadge(store);
    return job;
  });
  registerInvokeHandler('jobs:resume', (_event, args) => {
    const job = jobQueue.resumeJob(args.jobId);
    refreshDockBadge(store);
    return job;
  });
  registerInvokeHandler('jobs:cancel', (_event, args) => {
    const job = jobQueue.cancelJob(args.jobId);
    refreshDockBadge(store);
    return job;
  });
  registerInvokeHandler('monitor:get', (_event, args) =>
    store.listMonitorEntries(args?.limit ?? 800),
  );
  registerInvokeHandler('dialog:pick-video', async () => {
    const result = await dialog.showOpenDialog(requireMainWindow(), {
      properties: ['openFile'],
      filters: [
        { name: 'Video or Audio', extensions: ['mp4', 'mov', 'mkv', 'm4v', 'webm', 'mp3', 'wav'] },
      ],
    });
    return result.canceled ? null : (result.filePaths[0] ?? null);
  });
  registerInvokeHandler('dialog:pick-folder', async () => {
    const result = await dialog.showOpenDialog(requireMainWindow(), {
      properties: ['openDirectory', 'createDirectory'],
    });
    return result.canceled ? null : (result.filePaths[0] ?? null);
  });
  registerInvokeHandler('shell:open-path', async (_event, args) => {
    const openError = await shell.openPath(args.path);
    if (openError) {
      throw new Error(openError);
    }
    return null;
  });
  registerInvokeHandler('shell:reveal-path', (_event, args) => {
    shell.showItemInFolder(args.path);
    return null;
  });
  registerInvokeHandler('shell:open-external', async (_event, args) => {
    await shell.openExternal(args.url);
    return null;
  });
  registerInvokeHandler('terminal:open', (_event, args) => {
    const cwd = resolveTerminalCwd(args.cwd);
    const existing = [...terminalSessions.values()].find((session) => session.info.cwd === cwd);
    if (existing) {
      return existing.info;
    }

    const sessionId = crypto.randomUUID();
    const shell = resolveTerminalShell();
    const terminalProcess = spawnTerminalProcess(shell, cwd);

    const info: TerminalSessionInfo = { sessionId, cwd, shell };
    terminalSessions.set(sessionId, { info, process: terminalProcess });
    logEvent('terminal.opened', info);

    terminalProcess.stdout.on('data', (data) => {
      logProcessOutput('terminal.stdout', data.toString());
      emitToRenderer('terminal:data', { sessionId, data: data.toString() });
    });

    terminalProcess.stderr.on('data', (data) => {
      logProcessOutput('terminal.stderr', data.toString());
      emitToRenderer('terminal:data', { sessionId, data: data.toString() });
    });

    terminalProcess.on('exit', (exitCode) => {
      terminalSessions.delete(sessionId);
      logEvent('terminal.exited', {
        sessionId,
        cwd,
        exitCode: exitCode ?? 0,
      });
      const payload: TerminalExitEvent = { sessionId, exitCode: exitCode ?? 0 };
      emitToRenderer('terminal:exit', payload);
    });

    return info;
  });
  ipcMain.handle('terminal:write', (_event, args: { sessionId: string; data: string }) => {
    terminalSessions.get(args.sessionId)?.process.stdin.write(args.data);
    return null;
  });
  ipcMain.handle(
    'terminal:resize',
    (_event, args: { sessionId: string; cols: number; rows: number }) => {
      const session = terminalSessions.get(args.sessionId);
      if (!session) return null;
      return null;
    },
  );
  registerInvokeHandler('terminal:close', (_event, args) => {
    closeTerminalSession(args.sessionId);
    return null;
  });

  app.once('will-quit', () => {
    jobQueue.stop();
    store.repairInterruptedJobs(
      'ShipCut closed while tasks were still running. Resume to continue from the cached workspace.',
    );
    unsubscribeMonitorEntries();
  });
}

app.whenReady().then(() => {
  const menu = Menu.buildFromTemplate([
    {
      label: 'ShipCut',
      submenu: [
        { label: 'About ShipCut', role: 'about' },
        { type: 'separator' },
        { label: 'Hide ShipCut', role: 'hide' },
        { label: 'Hide Others', role: 'hideOthers' },
        { label: 'Show All', role: 'unhide' },
        { type: 'separator' },
        { label: 'Quit ShipCut', role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'Window',
      role: 'window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        { type: 'separator' },
        { role: 'front' },
        { role: 'close' },
      ],
    },
    {
      label: 'Community',
      submenu: [
        {
          label: 'GitHub',
          click: () => shell.openExternal('https://github.com/shipshitdev/shipcut'),
        },
        {
          label: '@shipshitdev on X',
          click: () => shell.openExternal('https://x.com/shipshitdev'),
        },
        {
          label: 'ShipShitShow on YouTube',
          click: () => shell.openExternal('https://www.youtube.com/@shipshitshow'),
        },
      ],
    },
  ]);
  Menu.setApplicationMenu(menu);
  fs.mkdirSync(dataDir(), { recursive: true });
  registerHandlers();
  logEvent('app.ready', {
    userData: app.getPath('userData'),
    dataDir: dataDir(),
  });
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('before-quit', () => {
  logEvent('app.before_quit');
  for (const sessionId of terminalSessions.keys()) {
    closeTerminalSession(sessionId);
  }
});

app.on('window-all-closed', () => {
  logEvent('app.window_all_closed');
  mainWindow = null;
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
