import type { ShipcutJob } from '@shipcut/shared';
import { ShipCutLogoMark } from '@shipcut/ui';
import { Button, cn } from '@shipshitdev/ui';
import { PanelLeftClose, PanelLeftOpen, Settings2, Terminal, X } from 'lucide-react';

type TitlebarProps = {
  activeJob: ShipcutJob | null;
  settingsOpen: boolean;
  settingsLabel?: string;
  sidebarCollapsed: boolean;
  terminalVisible: boolean;
  onToggleSidebar: () => void;
  onToggleSettings: () => void;
  onToggleTerminal: () => void;
};

export function Titlebar({
  activeJob,
  settingsOpen,
  settingsLabel = 'Settings',
  sidebarCollapsed,
  terminalVisible,
  onToggleSidebar,
  onToggleSettings,
  onToggleTerminal,
}: TitlebarProps) {
  // The dock is hidden while settings are open, so the toggle reflects what is shown.
  const terminalShown = terminalVisible && !settingsOpen;

  return (
    <header className="shipcut-titlebar">
      <div className="flex min-w-0 items-center gap-2 text-xs">
        <Button
          variant="ghost"
          size="icon-xs"
          className="shrink-0 app-region-no-drag"
          onClick={onToggleSidebar}
          title={sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'}
        >
          {sidebarCollapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
        </Button>
        <ShipCutLogoMark className="size-4 shrink-0" />
        {settingsOpen ? (
          <>
            <span className="text-muted">ShipCut</span>
            <span className="text-muted">/</span>
            <span className="truncate text-primary">{settingsLabel}</span>
          </>
        ) : activeJob ? (
          <>
            <span className="text-muted">ShipCut</span>
            <span className="text-muted">/</span>
            <span className="truncate text-primary">{activeJob.title}</span>
          </>
        ) : (
          <span className="font-semibold tracking-tight text-primary">ShipCut</span>
        )}
      </div>

      <div className="flex items-center gap-2 app-region-no-drag">
        <Button
          variant="ghost"
          size="icon-sm"
          className={cn(
            'app-region-no-drag hover:bg-elevated',
            terminalShown && 'shipcut-titlebar-action-active',
          )}
          onClick={onToggleTerminal}
          disabled={settingsOpen}
          title={terminalShown ? 'Hide terminal' : 'Show terminal'}
        >
          <Terminal size={14} className={terminalShown ? 'text-primary' : 'text-secondary'} />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          className={cn(
            'app-region-no-drag hover:bg-elevated',
            settingsOpen && 'shipcut-titlebar-action-active',
          )}
          onClick={onToggleSettings}
          title="Toggle Settings"
        >
          {settingsOpen ? (
            <X size={14} className="text-primary" />
          ) : (
            <Settings2 size={14} className="text-secondary" />
          )}
        </Button>
      </div>
    </header>
  );
}
