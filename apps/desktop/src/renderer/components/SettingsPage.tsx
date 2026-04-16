import {
  type PublishIntegrationKey,
  PublishTarget,
  type ShipcutCliStatus,
  type ShipcutSettings,
} from '@shipcut/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Switch,
} from '@shipcut/ui';
import { useEffect, useState } from 'react';
import { SocialPlatformChip, SocialPlatformMark } from './entityIcons';
import type { ShipcutSettingsSection } from './SettingsSidebar';

type SettingsPageProps = {
  section: ShipcutSettingsSection;
  settings: ShipcutSettings | null;
  saving: boolean;
  onSave: (next: ShipcutSettings) => Promise<void>;
};

const SECTION_META: Record<ShipcutSettingsSection, { title: string; description: string }> = {
  general: {
    title: 'General',
    description: 'Workspace defaults and where ShipCut stores source workspaces.',
  },
  integrations: {
    title: 'Integrations',
    description: 'Platform destinations for publish handoff and browser assist.',
  },
  pipeline: {
    title: 'Pipeline',
    description: 'Clip defaults, long-form target length, and publish behavior.',
  },
};

const TARGET_LABELS: Record<PublishTarget, string> = {
  [PublishTarget.YouTubeLong]: 'YouTube Long',
  [PublishTarget.YouTubeShort]: 'YouTube Short',
  [PublishTarget.InstagramReel]: 'Instagram Reel',
  [PublishTarget.TikTok]: 'TikTok',
  [PublishTarget.XTimeline]: 'X / Timeline',
};

const SHORT_TARGETS = [
  PublishTarget.YouTubeShort,
  PublishTarget.InstagramReel,
  PublishTarget.TikTok,
  PublishTarget.XTimeline,
] as const;

const INTEGRATION_ORDER: {
  key: PublishIntegrationKey;
  title: string;
  detail: string;
  placeholder: string;
  targets: PublishTarget[];
}[] = [
  {
    key: 'youtube',
    title: 'YouTube',
    detail: 'Long-form uploads and Shorts handoff.',
    placeholder: 'Main channel or brand name',
    targets: [PublishTarget.YouTubeLong, PublishTarget.YouTubeShort],
  },
  {
    key: 'tiktok',
    title: 'TikTok',
    detail: 'Vertical clips and caption-ready exports.',
    placeholder: '@shipshitdev',
    targets: [PublishTarget.TikTok],
  },
  {
    key: 'instagram',
    title: 'Instagram',
    detail: 'Reels handoff and account-specific upload destination.',
    placeholder: '@shipshitdev',
    targets: [PublishTarget.InstagramReel],
  },
  {
    key: 'x',
    title: 'X',
    detail: 'Timeline-native short posts for <=30s clips.',
    placeholder: '@shipshitdev',
    targets: [PublishTarget.XTimeline],
  },
];

export function SettingsPage({ section, settings, saving, onSave }: SettingsPageProps) {
  const [draft, setDraft] = useState<ShipcutSettings | null>(settings);
  const [cliStatus, setCliStatus] = useState<ShipcutCliStatus | null>(null);
  const [installingCli, setInstallingCli] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  useEffect(() => {
    if (section !== 'general') return;

    let cancelled = false;

    void window.shipcut.invoke('cli:status', undefined).then((status) => {
      if (!cancelled) {
        setCliStatus(status);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [section]);

  const meta = SECTION_META[section];

  const toggleTarget = (target: PublishTarget) => {
    if (!draft) return;
    const exists = draft.defaultShortTargets.includes(target);
    setDraft({
      ...draft,
      defaultShortTargets: exists
        ? draft.defaultShortTargets.filter((entry) => entry !== target)
        : [...draft.defaultShortTargets, target],
    });
  };

  const updateIntegration = (
    key: PublishIntegrationKey,
    patch: Partial<ShipcutSettings['publishIntegrations'][PublishIntegrationKey]>,
  ) => {
    if (!draft) return;
    setDraft({
      ...draft,
      publishIntegrations: {
        ...draft.publishIntegrations,
        [key]: {
          ...draft.publishIntegrations[key],
          ...patch,
        },
      },
    });
  };

  const enabledIntegrationCount = draft
    ? Object.values(draft.publishIntegrations).filter((integration) => integration.enabled).length
    : 0;

  return (
    <div className="flex-1 overflow-y-auto bg-primary p-8">
      <div className="max-w-4xl space-y-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
          <div className="space-y-2">
            <div className="text-[11px] font-medium tracking-[0.18em] text-muted uppercase">
              Settings
            </div>
            <h1 className="text-3xl font-semibold tracking-[-0.05em] text-primary">{meta.title}</h1>
            <p className="max-w-2xl text-sm leading-7 text-secondary">{meta.description}</p>
          </div>

          <Button
            className="justify-center"
            disabled={!draft || saving}
            onClick={() => {
              if (draft) {
                void onSave(draft);
              }
            }}
          >
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>

        {!draft ? (
          <div className="text-sm text-secondary">Loading settings…</div>
        ) : (
          <>
            {section === 'general' ? (
              <div className="space-y-5">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-[16px]">Workspace Root</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex gap-2">
                      <Input
                        value={draft.outputRoot}
                        onChange={(event) => setDraft({ ...draft, outputRoot: event.target.value })}
                        placeholder="shipcut or /absolute/path"
                      />
                      <Button
                        variant="secondary"
                        onClick={async () => {
                          const picked = await window.shipcut.invoke(
                            'dialog:pick-folder',
                            undefined,
                          );
                          if (picked) {
                            setDraft({ ...draft, outputRoot: picked });
                          }
                        }}
                      >
                        Browse
                      </Button>
                    </div>
                    <div className="text-sm leading-6 text-secondary">
                      New sources write their workspace under this root. Relative paths stay inside
                      app data; absolute paths let you put workspaces wherever you want.
                    </div>
                  </CardContent>
                </Card>

                <div className="flex flex-wrap gap-2">
                  <Badge>{enabledIntegrationCount} integrations active</Badge>
                  <Badge>{draft.defaultShortTargets.length} short targets enabled</Badge>
                  <Badge>{draft.longformTargetSec}s long-form target</Badge>
                </div>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-[16px]">CLI</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="text-sm leading-6 text-secondary">
                      Install the `shipcut` command so you can debug or run the pipeline from a
                      terminal.
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Badge>
                        {cliStatus?.installed ? 'Launcher installed' : 'Launcher not installed'}
                      </Badge>
                      <Badge>{cliStatus?.bunPath ? 'Bun available' : 'Bun missing'}</Badge>
                      <Badge>
                        {cliStatus?.installDirInPath
                          ? 'Install dir on PATH'
                          : 'Install dir not on PATH'}
                      </Badge>
                    </div>

                    <div className="rounded-lg border border-border bg-tertiary px-4 py-3 text-sm leading-6 text-secondary">
                      <div>Install dir: {cliStatus?.installDir ?? 'Loading…'}</div>
                      <div>Launcher: {cliStatus?.launcherPath ?? 'Loading…'}</div>
                      <div>Target: {cliStatus?.launcherTargetPath ?? 'Loading…'}</div>
                      <div>
                        Resolved command: {cliStatus?.resolvedCommandPath ?? 'Not found on PATH'}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        disabled={installingCli || !cliStatus?.bunPath}
                        onClick={async () => {
                          setInstallingCli(true);
                          try {
                            const nextStatus = await window.shipcut.invoke(
                              'cli:install',
                              undefined,
                            );
                            setCliStatus(nextStatus);
                          } finally {
                            setInstallingCli(false);
                          }
                        }}
                      >
                        {installingCli
                          ? 'Installing…'
                          : cliStatus?.installed
                            ? 'Reinstall CLI'
                            : 'Install CLI'}
                      </Button>
                      {cliStatus?.installDir ? (
                        <Button
                          variant="ghost"
                          onClick={() =>
                            void window.shipcut.invoke('shell:open-path', {
                              path: cliStatus.installDir,
                            })
                          }
                        >
                          Open Install Dir
                        </Button>
                      ) : null}
                    </div>

                    <div className="rounded-lg border border-border bg-tertiary px-4 py-3 text-sm leading-6 text-secondary">
                      Example: <code>shipcut list</code>
                      <br />
                      Example:{' '}
                      <code>shipcut process --youtube-url https://www.youtube.com/watch?v=...</code>
                    </div>

                    {!cliStatus?.installDirInPath ? (
                      <div className="text-sm leading-6 text-secondary">
                        Your install dir is not currently on `PATH`, so a new terminal may not find
                        `shipcut` until you add it.
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              </div>
            ) : null}

            {section === 'pipeline' ? (
              <div className="space-y-5">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-[16px]">Long-form Target Seconds</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Input
                      type="number"
                      min={120}
                      step={30}
                      value={String(draft.longformTargetSec)}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          longformTargetSec: Math.max(120, Number(event.target.value) || 600),
                        })
                      }
                    />
                    <div className="text-sm leading-6 text-secondary">
                      This controls how aggressively the long-form edit gets condensed.
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-[16px]">Default Short Targets</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {SHORT_TARGETS.map((target) => {
                        const active = draft.defaultShortTargets.includes(target);
                        const integrationKey = INTEGRATION_ORDER.find((integration) =>
                          integration.targets.includes(target),
                        )?.key;
                        const integrationEnabled = integrationKey
                          ? draft.publishIntegrations[integrationKey].enabled
                          : true;

                        return (
                          <Button
                            key={target}
                            type="button"
                            variant={active ? 'secondary' : 'ghost'}
                            onClick={() => toggleTarget(target)}
                            className="rounded-full px-4"
                          >
                            {TARGET_LABELS[target]}
                            {!integrationEnabled ? ' · paused' : ''}
                          </Button>
                        );
                      })}
                    </div>
                    <div className="text-sm leading-6 text-secondary">
                      Selected short targets render for matching clip durations. Disabled
                      integrations stay selectable here but do not receive publish bundles until
                      they are re-enabled.
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="flex items-center justify-between gap-4 p-5">
                    <div>
                      <div className="text-sm font-medium text-primary">Browser Assist</div>
                      <div className="mt-1 text-sm leading-6 text-secondary">
                        Automatically open enabled upload targets after publish bundles are
                        generated.
                      </div>
                    </div>
                    <Switch
                      checked={draft.enablePublishBrowserAssist}
                      onCheckedChange={(checked) =>
                        setDraft({ ...draft, enablePublishBrowserAssist: checked })
                      }
                    />
                  </CardContent>
                </Card>
              </div>
            ) : null}

            {section === 'integrations' ? (
              <div className="space-y-4">
                {INTEGRATION_ORDER.map((integration) => {
                  const config = draft.publishIntegrations[integration.key];

                  return (
                    <Card key={integration.key}>
                      <CardContent className="space-y-4 p-5">
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <div className="flex items-center gap-3">
                              <SocialPlatformMark platform={integration.key} />
                              <div className="text-sm font-medium text-primary">
                                {integration.title}
                              </div>
                            </div>
                            <div className="mt-1 text-sm leading-6 text-secondary">
                              {integration.detail}
                            </div>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {integration.targets.map((target) => (
                                <SocialPlatformChip
                                  key={target}
                                  platform={integration.key}
                                  label={TARGET_LABELS[target]}
                                />
                              ))}
                            </div>
                          </div>
                          <Switch
                            checked={config.enabled}
                            onCheckedChange={(checked) =>
                              updateIntegration(integration.key, { enabled: checked })
                            }
                          />
                        </div>

                        <div className="grid gap-3 md:grid-cols-[0.85fr_1.15fr]">
                          <div className="space-y-2">
                            <div className="text-sm font-medium text-primary">Account Label</div>
                            <Input
                              value={config.accountLabel}
                              onChange={(event) =>
                                updateIntegration(integration.key, {
                                  accountLabel: event.target.value,
                                })
                              }
                              placeholder={integration.placeholder}
                            />
                            <div className="text-sm leading-6 text-secondary">
                              Saved into publish metadata so you know which profile each handoff
                              belongs to.
                            </div>
                          </div>

                          <div className="space-y-2">
                            <div className="text-sm font-medium text-primary">Upload URL</div>
                            <div className="flex gap-2">
                              <Input
                                value={config.uploadUrl}
                                onChange={(event) =>
                                  updateIntegration(integration.key, {
                                    uploadUrl: event.target.value,
                                  })
                                }
                                placeholder="https://..."
                              />
                              <Button
                                variant="secondary"
                                onClick={() =>
                                  void window.shipcut.invoke('shell:open-external', {
                                    url: config.uploadUrl,
                                  })
                                }
                              >
                                Open
                              </Button>
                            </div>
                            <div className="text-sm leading-6 text-secondary">
                              Override the default destination if you want browser assist to land on
                              a specific channel, account, or creator dashboard.
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
