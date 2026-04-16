import type {
  ShipcutJob,
  TerminalDataEvent,
  TerminalExitEvent,
  TerminalSessionInfo,
} from '@shipcut/shared';
import { FitAddon } from '@xterm/addon-fit';
import { WebLinksAddon } from '@xterm/addon-web-links';
import { Terminal } from '@xterm/xterm';
import '@xterm/xterm/css/xterm.css';
import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { Badge, Button, ChevronDown, ChevronUp, MoreHorizontal, Plus, X } from '@shipcut/ui';

type TerminalDockProps = {
  job: ShipcutJob | null;
  height: number;
  onClose: () => void;
  onExpand: () => void;
  onResizeMouseDown: (event: ReactMouseEvent<HTMLButtonElement>) => void;
};

function readCssColor(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

function buildTerminalTheme() {
  return {
    background: readCssColor('--bg-secondary', '#0c0d10'),
    foreground: readCssColor('--text-secondary', '#b4b4bc'),
    cursor: readCssColor('--text-primary', '#f4f4f5'),
    selectionBackground: 'rgba(244, 244, 245, 0.18)',
    black: readCssColor('--bg-elevated', '#1a1c21'),
    red: '#ef4444',
    green: '#10b981',
    yellow: '#f59e0b',
    blue: '#3b82f6',
    magenta: '#a855f7',
    cyan: '#06b6d4',
    white: readCssColor('--text-primary', '#f4f4f5'),
    brightBlack: readCssColor('--text-muted', '#6b6b78'),
    brightRed: '#f87171',
    brightGreen: '#34d399',
    brightYellow: '#fbbf24',
    brightBlue: '#60a5fa',
    brightMagenta: '#c084fc',
    brightCyan: '#22d3ee',
    brightWhite: readCssColor('--accent', '#fafafa'),
  };
}

export function TerminalDock({ job, height, onClose, onExpand, onResizeMouseDown }: TerminalDockProps) {
  const [session, setSession] = useState<TerminalSessionInfo | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const sessionRef = useRef<TerminalSessionInfo | null>(null);
  const reconnectRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const terminal = new Terminal({
      theme: buildTerminalTheme(),
      fontFamily: '"SF Mono", SFMono-Regular, Consolas, Menlo, monospace',
      fontSize: 12,
      lineHeight: 1.45,
      cursorBlink: true,
      scrollback: 5000,
    });

    const fitAddon = new FitAddon();
    terminal.loadAddon(fitAddon);
    terminal.loadAddon(new WebLinksAddon());
    terminal.open(containerRef.current);
    fitAddon.fit();

    terminal.onData((data) => {
      const current = sessionRef.current;
      if (!current) return;
      void window.shipcut.invoke('terminal:write', { sessionId: current.sessionId, data });
    });

    const resizeObserver = new ResizeObserver(() => {
      fitAddon.fit();
      const current = sessionRef.current;
      if (!current) return;
      void window.shipcut.invoke('terminal:resize', {
        sessionId: current.sessionId,
        cols: terminal.cols,
        rows: terminal.rows,
      });
    });
    resizeObserver.observe(containerRef.current);

    termRef.current = terminal;
    fitRef.current = fitAddon;

    return () => {
      resizeObserver.disconnect();
      terminal.dispose();
      termRef.current = null;
      fitRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!termRef.current) return;

    const offData = window.shipcut.onTerminalData((payload: TerminalDataEvent) => {
      if (payload.sessionId !== sessionRef.current?.sessionId) return;
      termRef.current?.write(payload.data);
    });

    const offExit = window.shipcut.onTerminalExit((payload: TerminalExitEvent) => {
      if (payload.sessionId !== sessionRef.current?.sessionId) return;
      termRef.current?.writeln(`\r\n[process exited with code ${payload.exitCode}]`);
      sessionRef.current = null;
      setSession(null);
    });

    return () => {
      offData();
      offExit();
    };
  }, []);

  useEffect(() => {
    const terminal = termRef.current;
    const fitAddon = fitRef.current;
    if (!terminal || !fitAddon) return;

    let cancelled = false;

    const connect = async () => {
      const targetCwd = job?.workspaceDir;
      if (sessionRef.current?.cwd === targetCwd && sessionRef.current) {
        fitAddon.fit();
        await window.shipcut.invoke('terminal:resize', {
          sessionId: sessionRef.current.sessionId,
          cols: terminal.cols,
          rows: terminal.rows,
        });
        return;
      }

      if (sessionRef.current) {
        await window.shipcut.invoke('terminal:close', { sessionId: sessionRef.current.sessionId });
      }

      terminal.reset();
      const nextSession = await window.shipcut.invoke('terminal:open', { cwd: targetCwd });
      if (cancelled) {
        await window.shipcut.invoke('terminal:close', { sessionId: nextSession.sessionId });
        return;
      }

      sessionRef.current = nextSession;
      setSession(nextSession);
      fitAddon.fit();
      await window.shipcut.invoke('terminal:resize', {
        sessionId: nextSession.sessionId,
        cols: terminal.cols,
        rows: terminal.rows,
      });
    };

    reconnectRef.current = connect;
    void connect();

    return () => {
      cancelled = true;
      reconnectRef.current = null;
    };
  }, [job?.workspaceDir]);

  useEffect(() => {
    const terminal = termRef.current;
    const fitAddon = fitRef.current;
    const current = sessionRef.current;
    if (!terminal || !fitAddon || !current) return;

    fitAddon.fit();
    void window.shipcut.invoke('terminal:resize', {
      sessionId: current.sessionId,
      cols: terminal.cols,
      rows: terminal.rows,
    });
  }, [height]);

  useEffect(() => {
    return () => {
      const current = sessionRef.current;
      if (!current) return;
      void window.shipcut.invoke('terminal:close', { sessionId: current.sessionId });
    };
  }, []);

  async function restartTerminalSession(): Promise<void> {
    await reconnectRef.current?.();
  }

  async function clearTerminalBuffer(): Promise<void> {
    termRef.current?.clear();
    await restartTerminalSession();
  }

  return (
    <div className="flex shrink-0 flex-col border-t border-border bg-secondary" style={{ height }}>
      <Button
        type="button"
        variant="ghost"
        aria-label="Resize terminal dock"
        className="h-1 w-full shrink-0 rounded-none p-0 cursor-ns-resize transition-colors hover:bg-white/20"
        onMouseDown={onResizeMouseDown}
      />

      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <div className="min-w-0">
          <div className="text-[11px] font-medium tracking-[0.18em] text-muted uppercase">
            Terminal
          </div>
          <div className="truncate text-xs text-secondary">
            {session?.cwd ?? job?.workspaceDir ?? 'Opening shell...'}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Badge>{job ? 'job' : 'workspace'}</Badge>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="h-6 w-6 rounded-sm hover:bg-elevated"
            onClick={() => void restartTerminalSession()}
            title="New terminal session"
            aria-label="New terminal session"
          >
            <Plus size={14} className="text-primary" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="h-6 w-6 rounded-sm hover:bg-elevated"
            onClick={() => void clearTerminalBuffer()}
            title="Reset terminal"
            aria-label="Reset terminal"
          >
            <ChevronDown size={14} className="text-primary" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="h-6 w-6 rounded-sm hover:bg-elevated"
            onClick={() => void clearTerminalBuffer()}
            title="Terminal actions"
            aria-label="Terminal actions"
          >
            <MoreHorizontal size={14} className="text-primary" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="h-6 w-6 rounded-sm hover:bg-elevated"
            onClick={onExpand}
            title="Expand terminal"
            aria-label="Expand terminal"
          >
            <ChevronUp size={14} className="text-primary" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="h-6 w-6 rounded-sm hover:bg-elevated"
            onClick={onClose}
            title="Close terminal"
            aria-label="Close terminal"
          >
            <X size={14} className="text-primary" />
          </Button>
        </div>
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div ref={containerRef} className="absolute inset-0" />
      </div>
    </div>
  );
}
