import { Button, cn } from '@shipshitdev/ui';
import { ChevronLeft, Globe, Settings2, Workflow } from 'lucide-react';

export type ShipcutSettingsSection = 'general' | 'integrations' | 'pipeline';

type SettingsSidebarProps = {
  section: ShipcutSettingsSection;
  width: number;
  onBack: () => void;
  onSelectSection: (section: ShipcutSettingsSection) => void;
};

const SECTIONS: {
  key: ShipcutSettingsSection;
  label: string;
  icon: React.ReactNode;
}[] = [
  {
    key: 'general',
    label: 'General',
    icon: <Settings2 size={14} />,
  },
  {
    key: 'integrations',
    label: 'Integrations',
    icon: <Globe size={14} />,
  },
  {
    key: 'pipeline',
    label: 'Pipeline',
    icon: <Workflow size={14} />,
  },
];

export function SettingsSidebar({
  section,
  width,
  onBack,
  onSelectSection,
}: SettingsSidebarProps) {
  return (
    <aside
      className="flex shrink-0 flex-col border-r border-line bg-primary"
      style={{ width, minWidth: width }}
    >
      <div className="px-2 pt-2 pb-1">
        <Button
          variant="ghost"
          className="h-auto w-full justify-start gap-2 px-3 py-2 text-[13px] font-normal text-secondary app-region-no-drag"
          onClick={onBack}
        >
          <span className="shrink-0 text-muted">
            <ChevronLeft size={14} />
          </span>
          Back to app
        </Button>
      </div>

      <div className="mt-1 px-2">
        {SECTIONS.map(({ key, label, icon }) => (
          <Button
            key={key}
            variant="ghost"
            className={cn(
              'h-auto w-full justify-start gap-2 px-3 py-2 text-[13px] font-normal text-secondary app-region-no-drag',
              section === key && 'bg-tertiary text-primary',
            )}
            onClick={() => onSelectSection(key)}
          >
            <span className="shrink-0 text-muted">{icon}</span>
            {label}
          </Button>
        ))}
      </div>
    </aside>
  );
}
