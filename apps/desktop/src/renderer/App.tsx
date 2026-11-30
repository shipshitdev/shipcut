import type { ShipcutJob, ShipcutSettings, ShipcutSkill, SourceInput } from '@shipcut/shared';
import {
  Button,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from '@shipshitdev/ui';
import {
  Activity,
  DollarSign,
  Folder,
  Inbox,
  LayoutGrid,
  Plus,
  Settings2,
  Sparkles,
  Upload,
} from 'lucide-react';
import { type MouseEvent as ReactMouseEvent, useEffect, useRef, useState } from 'react';
import { ActivityView } from './components/ActivityView';
import { CostsView } from './components/CostsView';
import { InboxView } from './components/InboxView';
import { JobDetail } from './components/JobDetail';
import { OverviewView } from './components/OverviewView';
import { SettingsPage } from './components/SettingsPage';
import { SettingsSidebar, type ShipcutSettingsSection } from './components/SettingsSidebar';
import { type ShipcutAppView, Sidebar } from './components/Sidebar';
import { SkillsView } from './components/SkillsView';
import { SourceModal } from './components/SourceModal';
import { TerminalDock } from './components/TerminalDock';
import { Titlebar } from './components/Titlebar';
import { countAttentionItems, type MonitorTab } from './components/terminal-monitor';

const DEFAULT_TERMINAL_HEIGHT = 240;
const COLLAPSED_TERMINAL_HEIGHT = 44;

async function refreshJobs(): Promise<ShipcutJob[]> {
  return window.shipcut.invoke('jobs:list', undefined);
}

function containsFiles(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files');
}

function readDroppedFilePath(event: DragEvent): string | null {
  const file = event.dataTransfer?.files?.[0] as (File & { path?: string }) | undefined;
  return file?.path ?? null;
}

type ResizeHandleProps = {
  ariaLabel: string;
  onMouseDown: (event: ReactMouseEvent<HTMLButtonElement>) => void;
};

function ResizeHandle({ ariaLabel, onMouseDown }: ResizeHandleProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      aria-label={ariaLabel}
      className="h-full w-1 shrink-0 rounded-none p-0 cursor-col-resize transition-colors hover:bg-line-strong"
      onMouseDown={onMouseDown}
    />
  );
}

export function App() {
  const [jobs, setJobs] = useState<ShipcutJob[]>([]);
  const [skills, setSkills] = useState<ShipcutSkill[]>([]);
  const [settings, setSettings] = useState<ShipcutSettings | null>(null);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [view, setView] = useState<ShipcutAppView>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [terminalVisible, setTerminalVisible] = useState(false);
  const [terminalCollapsed, setTerminalCollapsed] = useState(false);
  const [sourceModalOpen, setSourceModalOpen] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [settingsSection, setSettingsSection] = useState<ShipcutSettingsSection>('general');
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [creatingJob, setCreatingJob] = useState(false);
  const [retryingJobId, setRetryingJobId] = useState<string | null>(null);
  const [pausingJobId, setPausingJobId] = useState<string | null>(null);
  const [resumingJobId, setResumingJobId] = useState<string | null>(null);
  const [cancelingJobId, setCancelingJobId] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(248);
  const [terminalHeight, setTerminalHeight] = useState(DEFAULT_TERMINAL_HEIGHT);
  const [terminalRequestedTab, setTerminalRequestedTab] = useState<MonitorTab | null>(null);
  const [terminalRequestedTabToken, setTerminalRequestedTabToken] = useState(0);
  const [fileDropActive, setFileDropActive] = useState(false);
  const previousAttentionCountRef = useRef(0);

  async function syncSettings(): Promise<void> {
    const nextSettings = await window.shipcut.invoke('settings:get', undefined);
    setSettings(nextSettings);
  }

  async function syncSkills(): Promise<void> {
    const nextSkills = await window.shipcut.invoke('skills:list', undefined);
    setSkills(nextSkills);
  }

  useEffect(() => {
    let mounted = true;

    const syncJobs = async () => {
      const nextJobs = await refreshJobs();
      if (!mounted) return;
      setJobs(nextJobs);
      setActiveJobId((current) =>
        current && nextJobs.some((job) => job.id === current) ? current : (nextJobs[0]?.id ?? null),
      );
    };

    void syncJobs();
    void syncSettings();
    void syncSkills();

    const interval = window.setInterval(() => {
      void syncJobs();
    }, 5000);

    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (!event.metaKey && !event.ctrlKey) return;

      if (event.key.toLowerCase() === 'n') {
        event.preventDefault();
        setSourceModalOpen(true);
      }

      if (event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandPaletteOpen(true);
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    let dragDepth = 0;

    const onDragEnter = (event: DragEvent) => {
      if (!containsFiles(event)) return;
      event.preventDefault();
      dragDepth += 1;
      setFileDropActive(true);
    };

    const onDragOver = (event: DragEvent) => {
      if (!containsFiles(event)) return;
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = 'copy';
      }
      setFileDropActive(true);
    };

    const onDragLeave = (event: DragEvent) => {
      if (!containsFiles(event)) return;
      event.preventDefault();
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) {
        setFileDropActive(false);
      }
    };

    const onDrop = (event: DragEvent) => {
      if (!containsFiles(event)) return;
      event.preventDefault();
      dragDepth = 0;
      setFileDropActive(false);
      const filePath = readDroppedFilePath(event);
      if (!filePath) return;
      void createAndRunJob({ type: 'file', filePath });
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);

    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [creatingJob]);

  useEffect(() => {
    if (view === 'project' && !activeJobId) {
      setView('overview');
    }
  }, [activeJobId, view]);

  useEffect(() => {
    const nextAttentionCount = countAttentionItems(jobs);
    const previousAttentionCount = previousAttentionCountRef.current;

    if (nextAttentionCount > previousAttentionCount && !settingsVisible) {
      setTerminalVisible(true);
      setTerminalCollapsed(false);
      setTerminalRequestedTab('problems');
      setTerminalRequestedTabToken((current) => current + 1);
    }

    previousAttentionCountRef.current = nextAttentionCount;
  }, [jobs, settingsVisible]);

  const activeJob = jobs.find((job) => job.id === activeJobId) ?? null;

  async function createAndRunJob(source: SourceInput): Promise<void> {
    if (creatingJob) return;
    setCreatingJob(true);
    try {
      const created = await window.shipcut.invoke('jobs:create', source);
      setActiveJobId(created.id);
      setView('project');
      setSourceModalOpen(false);

      const running = await window.shipcut.invoke('jobs:run', { jobId: created.id });
      const nextJobs = await refreshJobs();
      setJobs(nextJobs);
      setActiveJobId(running.id);
    } catch (error) {
      console.error('Failed to create or run job', error);
      const nextJobs = await refreshJobs();
      setJobs(nextJobs);
    } finally {
      setCreatingJob(false);
    }
  }

  async function saveSettings(nextSettings: ShipcutSettings): Promise<void> {
    setSavingSettings(true);
    try {
      const saved = await window.shipcut.invoke('settings:update', nextSettings);
      setSettings(saved);
    } finally {
      setSavingSettings(false);
    }
  }

  async function retryJob(jobId: string): Promise<void> {
    if (retryingJobId) return;
    setRetryingJobId(jobId);
    try {
      const retried = await window.shipcut.invoke('jobs:retry', { jobId });
      const nextJobs = await refreshJobs();
      setJobs(nextJobs);
      setActiveJobId(retried.id);
      setView('project');
    } catch (error) {
      console.error(`Failed to retry job ${jobId}`, error);
      const nextJobs = await refreshJobs();
      setJobs(nextJobs);
    } finally {
      setRetryingJobId(null);
    }
  }

  async function pauseJob(jobId: string): Promise<void> {
    if (pausingJobId) return;
    setPausingJobId(jobId);
    try {
      await window.shipcut.invoke('jobs:pause', { jobId });
      setJobs(await refreshJobs());
    } finally {
      setPausingJobId(null);
    }
  }

  async function resumeJob(jobId: string): Promise<void> {
    if (resumingJobId) return;
    setResumingJobId(jobId);
    try {
      await window.shipcut.invoke('jobs:resume', { jobId });
      setJobs(await refreshJobs());
    } finally {
      setResumingJobId(null);
    }
  }

  async function cancelJob(jobId: string): Promise<void> {
    if (cancelingJobId) return;
    setCancelingJobId(jobId);
    try {
      await window.shipcut.invoke('jobs:cancel', { jobId });
      setJobs(await refreshJobs());
    } finally {
      setCancelingJobId(null);
    }
  }

  function startHorizontalResize(
    event: ReactMouseEvent<HTMLButtonElement>,
    current: number,
    setValue: (value: number) => void,
    min: number,
    max: number,
  ) {
    event.preventDefault();
    const startX = event.clientX;

    const onMove = (moveEvent: MouseEvent) => {
      const nextValue = Math.min(max, Math.max(min, current + moveEvent.clientX - startX));
      setValue(nextValue);
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  function startVerticalResize(event: ReactMouseEvent<HTMLButtonElement>, current: number) {
    event.preventDefault();
    const startY = event.clientY;

    const onMove = (moveEvent: MouseEvent) => {
      const maxHeight = Math.max(320, window.innerHeight - 88);
      const nextValue = Math.min(maxHeight, Math.max(180, current + startY - moveEvent.clientY));
      setTerminalCollapsed(false);
      setTerminalHeight(nextValue);
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  function toggleTerminal(): void {
    if (terminalVisible) {
      setTerminalVisible(false);
      setTerminalCollapsed(false);
      return;
    }

    setTerminalHeight(DEFAULT_TERMINAL_HEIGHT);
    setTerminalCollapsed(false);
    setTerminalVisible(true);
  }

  function expandTerminal(): void {
    setTerminalHeight(DEFAULT_TERMINAL_HEIGHT);
    setTerminalCollapsed(false);
    setTerminalVisible(true);
  }

  function collapseTerminal(): void {
    setTerminalCollapsed(true);
    setTerminalVisible(true);
  }

  function openSettings(section: ShipcutSettingsSection = 'general'): void {
    setSettingsSection(section);
    setSettingsVisible(true);
    setTerminalVisible(false);
    setTerminalCollapsed(false);
  }

  function closeSettings(): void {
    setSettingsVisible(false);
    setSettingsSection('general');
  }

  function toggleSettings(): void {
    if (settingsVisible) {
      closeSettings();
      return;
    }
    openSettings();
  }

  const orderedJobs = [...jobs].sort((left, right) =>
    right.updatedAt.localeCompare(left.updatedAt),
  );
  const settingsLabel =
    settingsSection === 'integrations'
      ? 'Integrations'
      : settingsSection === 'pipeline'
        ? 'Pipeline'
        : 'Settings';

  return (
    <div className="relative flex h-screen flex-col overflow-hidden bg-primary text-primary">
      <Titlebar
        activeJob={view === 'project' ? activeJob : null}
        settingsOpen={settingsVisible}
        settingsLabel={settingsLabel}
        sidebarCollapsed={sidebarCollapsed}
        terminalVisible={terminalVisible}
        onToggleSidebar={() => setSidebarCollapsed((value) => !value)}
        onToggleSettings={toggleSettings}
        onToggleTerminal={toggleTerminal}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {settingsVisible ? (
          <SettingsSidebar
            section={settingsSection}
            width={sidebarWidth}
            onBack={closeSettings}
            onSelectSection={setSettingsSection}
          />
        ) : (
          <Sidebar
            activeJobId={activeJobId}
            collapsed={sidebarCollapsed}
            jobs={orderedJobs}
            view={view}
            width={sidebarWidth}
            onCreateSource={() => setSourceModalOpen(true)}
            onOpenSettings={() => openSettings()}
            onSelectJob={(jobId) => {
              setActiveJobId(jobId);
              setView('project');
            }}
            onSelectView={setView}
          />
        )}

        {!sidebarCollapsed && (
          <ResizeHandle
            ariaLabel="Resize sidebar"
            onMouseDown={(event) =>
              startHorizontalResize(event, sidebarWidth, setSidebarWidth, 220, 280)
            }
          />
        )}

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <main className="flex min-h-0 flex-1 overflow-hidden">
            {settingsVisible ? (
              <SettingsPage
                section={settingsSection}
                settings={settings}
                saving={savingSettings}
                onSave={saveSettings}
              />
            ) : view === 'activity' ? (
              <ActivityView
                jobs={orderedJobs}
                onSelectJob={(jobId) => {
                  setActiveJobId(jobId);
                  setView('project');
                }}
                onCreateSource={() => setSourceModalOpen(true)}
              />
            ) : view === 'inbox' ? (
              <InboxView
                jobs={orderedJobs}
                onSelectJob={(jobId) => {
                  setActiveJobId(jobId);
                  setView('project');
                }}
              />
            ) : view === 'costs' ? (
              <CostsView
                jobs={orderedJobs}
                onSelectJob={(jobId) => {
                  setActiveJobId(jobId);
                  setView('project');
                }}
              />
            ) : view === 'skills' ? (
              <SkillsView skills={skills} onRefresh={syncSkills} />
            ) : view === 'project' && activeJob ? (
              <div className="h-full overflow-y-auto bg-primary p-6">
                <JobDetail
                  job={activeJob}
                  onCreateSource={() => setSourceModalOpen(true)}
                  onOpenSettings={() => openSettings()}
                  onRetryJob={retryJob}
                  onPauseJob={pauseJob}
                  onResumeJob={resumeJob}
                  onCancelJob={cancelJob}
                  retrying={retryingJobId === activeJob?.id}
                  pausing={pausingJobId === activeJob?.id}
                  resuming={resumingJobId === activeJob?.id}
                  canceling={cancelingJobId === activeJob?.id}
                />
              </div>
            ) : (
              <OverviewView
                jobs={orderedJobs}
                onCreateSource={() => setSourceModalOpen(true)}
                onSelectJob={(jobId) => {
                  setActiveJobId(jobId);
                  setView('project');
                }}
              />
            )}
          </main>

          {terminalVisible && !settingsVisible ? (
            <TerminalDock
              jobs={jobs}
              activeJobId={activeJobId}
              collapsed={terminalCollapsed}
              height={terminalCollapsed ? COLLAPSED_TERMINAL_HEIGHT : terminalHeight}
              onClose={() => setTerminalVisible(false)}
              onCollapse={collapseTerminal}
              onExpand={expandTerminal}
              onRetryJob={retryJob}
              onSelectJob={(jobId) => {
                setActiveJobId(jobId);
                setView('project');
              }}
              retryingJobId={retryingJobId}
              tabOverride={terminalRequestedTab}
              tabOverrideToken={terminalRequestedTabToken}
              onResizeMouseDown={(event) => startVerticalResize(event, terminalHeight)}
            />
          ) : null}
        </div>
      </div>

      <div
        aria-hidden={!fileDropActive}
        className={`pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-primary/85 transition-[opacity,backdrop-filter] duration-150 ease-out ${
          fileDropActive ? 'opacity-100 backdrop-blur-sm' : 'opacity-0 backdrop-blur-0'
        }`}
      >
        <div
          className={`rounded-2xl border border-line bg-secondary px-8 py-8 text-center shadow-2xl shadow-black/45 transition-transform duration-150 ease-out ${
            fileDropActive ? 'scale-100' : 'scale-95'
          }`}
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-line bg-tertiary">
            <Upload size={18} className="text-primary" />
          </div>
          <div className="mt-4 text-lg font-semibold text-primary">
            Drop Video File To Create A Source
          </div>
          <div className="mt-2 text-sm leading-6 text-secondary">
            ShipCut will open a new workspace and run the pipeline immediately.
          </div>
        </div>
      </div>

      <SourceModal
        open={sourceModalOpen}
        creating={creatingJob}
        onClose={() => {
          if (!creatingJob) {
            setSourceModalOpen(false);
          }
        }}
        onSubmit={createAndRunJob}
      />

      <CommandDialog open={commandPaletteOpen} onOpenChange={setCommandPaletteOpen}>
        <CommandInput placeholder="Jump to a view, source, or action..." />
        <CommandList>
          <CommandEmpty>No matching action or source.</CommandEmpty>
          <CommandGroup heading="Actions">
            <CommandItem
              onSelect={() => {
                setCommandPaletteOpen(false);
                setSourceModalOpen(true);
                setSettingsVisible(false);
              }}
            >
              <Plus size={14} />
              <span>New Source</span>
              <CommandShortcut>⌘N</CommandShortcut>
            </CommandItem>
            <CommandItem
              onSelect={() => {
                setCommandPaletteOpen(false);
                openSettings();
              }}
            >
              <Settings2 size={14} />
              <span>Settings</span>
            </CommandItem>
          </CommandGroup>

          <CommandGroup heading="Views">
            <CommandItem
              onSelect={() => {
                setCommandPaletteOpen(false);
                setSettingsVisible(false);
                setView('overview');
              }}
            >
              <LayoutGrid size={14} />
              <span>Overview</span>
            </CommandItem>
            <CommandItem
              onSelect={() => {
                setCommandPaletteOpen(false);
                setSettingsVisible(false);
                setView('inbox');
              }}
            >
              <Inbox size={14} />
              <span>Inbox</span>
            </CommandItem>
            <CommandItem
              onSelect={() => {
                setCommandPaletteOpen(false);
                setSettingsVisible(false);
                setView('activity');
              }}
            >
              <Activity size={14} />
              <span>Activity</span>
            </CommandItem>
            <CommandItem
              onSelect={() => {
                setCommandPaletteOpen(false);
                setSettingsVisible(false);
                setView('costs');
              }}
            >
              <DollarSign size={14} />
              <span>Costs</span>
            </CommandItem>
            <CommandItem
              onSelect={() => {
                setCommandPaletteOpen(false);
                setSettingsVisible(false);
                setView('skills');
              }}
            >
              <Sparkles size={14} />
              <span>Skills</span>
            </CommandItem>
          </CommandGroup>

          <CommandGroup heading="Sources">
            {orderedJobs.map((job) => (
              <CommandItem
                key={job.id}
                onSelect={() => {
                  setCommandPaletteOpen(false);
                  setSettingsVisible(false);
                  setActiveJobId(job.id);
                  setView('project');
                }}
              >
                <Folder size={14} />
                <span>{job.title}</span>
                <CommandShortcut>{job.stage}</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </div>
  );
}
