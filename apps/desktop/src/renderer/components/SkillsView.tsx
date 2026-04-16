import type { ShipcutSkill } from '@shipcut/shared';
import { Badge, Button, cn } from '@shipcut/ui';
import { useEffect, useMemo, useState } from 'react';

type SkillsViewProps = {
  skills: ShipcutSkill[];
  onRefresh: () => Promise<void>;
};

function formatPhaseLabel(phase: string): string {
  const normalized = phase.replace(/[-_]/g, ' ').trim();
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

export function SkillsView({ skills, onRefresh }: SkillsViewProps) {
  const [activeKey, setActiveKey] = useState<string | null>(skills[0]?.key ?? null);
  const [draft, setDraft] = useState('');
  const [draftDirty, setDraftDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const activeSkill = useMemo(
    () => skills.find((skill) => skill.key === activeKey) ?? skills[0] ?? null,
    [activeKey, skills],
  );

  useEffect(() => {
    if (!activeSkill) {
      setDraft('');
      setDraftDirty(false);
      return;
    }
    setDraft(activeSkill.content);
    setDraftDirty(false);
  }, [activeSkill]);

  useEffect(() => {
    if (activeSkill) return;
    if (skills[0]) {
      setActiveKey(skills[0].key);
    }
  }, [activeSkill, skills]);

  async function handleSave(): Promise<void> {
    if (!activeSkill || saving) return;
    setSaving(true);
    try {
      await window.shipcut.invoke('skills:write', {
        key: activeSkill.key,
        content: draft,
      });
      await onRefresh();
      setDraftDirty(false);
    } finally {
      setSaving(false);
    }
  }

  if (skills.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-secondary">
        No local skills found.
      </div>
    );
  }

  return (
    <div className="flex flex-1 overflow-hidden bg-primary">
      <aside className="w-[260px] shrink-0 overflow-y-auto border-r border-border bg-primary">
        <div className="p-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
            Pipeline Skills
          </h3>
          <p className="mb-4 text-[11px] leading-relaxed text-secondary">
            Edit the prompt that drives each phase of the ShipCut pipeline. Changes save back to the
            local `skills/` folder and apply on the next run.
          </p>

          <ul className="flex flex-col gap-1">
            {skills.map((skill) => {
              const isActive = skill.key === activeSkill?.key;
              return (
                <li key={skill.key}>
                  <Button
                    variant="ghost"
                    onClick={() => setActiveKey(skill.key)}
                    className={cn(
                      'h-auto w-full justify-start rounded px-3 py-2 text-left text-[13px] border border-transparent whitespace-normal',
                      isActive
                        ? 'bg-tertiary text-primary border-border'
                        : 'text-secondary hover:bg-hover hover:text-primary',
                    )}
                  >
                    <div className="flex w-full flex-col gap-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">{skill.name}</span>
                        <Badge>v{skill.schemaVersion}</Badge>
                      </div>
                      <p className="text-[11px] leading-snug text-muted">{skill.description}</p>
                    </div>
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>
      </aside>

      <section className="flex-1 overflow-y-auto bg-primary">
        <div className="max-w-5xl p-8">
          {activeSkill ? (
            <>
              <header className="mb-4 flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold text-primary">{activeSkill.name}</h3>
                  <p className="mt-0.5 text-[12px] text-secondary">{activeSkill.description}</p>
                  <div className="mt-2 flex items-center gap-3 text-[11px] text-muted">
                    <span>Phase: {formatPhaseLabel(activeSkill.phase)}</span>
                    <span>Source: local file</span>
                    <span>Updated: {new Date(activeSkill.updatedAt).toLocaleString()}</span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {draftDirty ? <span className="text-[11px] text-warning">Unsaved changes</span> : null}
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setDraft(activeSkill.content);
                      setDraftDirty(false);
                    }}
                    disabled={!draftDirty || saving}
                  >
                    Reset
                  </Button>
                  <Button onClick={() => void handleSave()} disabled={!draftDirty || saving}>
                    {saving ? 'Saving…' : 'Save'}
                  </Button>
                </div>
              </header>

              <textarea
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  setDraftDirty(true);
                }}
                spellCheck={false}
                className="min-h-[560px] w-full rounded-md border border-border bg-secondary px-4 py-4 font-mono text-[12px] leading-relaxed text-primary outline-none focus:border-border-strong"
              />

              <div className="mt-4 rounded border border-border bg-secondary p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  File Path
                </div>
                <div className="mt-2 break-all font-mono text-[12px] text-secondary">{activeSkill.path}</div>
              </div>
            </>
          ) : null}
        </div>
      </section>
    </div>
  );
}
