import {
  PublishTarget,
  type PublishIntegrationKey,
  type ShipcutSettings,
} from '@shipcut/shared';
import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Modal,
  ModalFooter,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@shipcut/ui';

type SettingsModalProps = {
  open: boolean;
  settings: ShipcutSettings | null;
  saving: boolean;
  onClose: () => void;
  onSave: (next: ShipcutSettings) => Promise<void>;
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

export function SettingsModal({
  open,
  settings,
  saving,
  onClose,
  onSave,
}: SettingsModalProps) {
  const [draft, setDraft] = useState<ShipcutSettings | null>(settings);

  useEffect(() => {
    if (open) {
      setDraft(settings);
    }
  }, [open, settings]);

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
    <Modal open={open} onClose={onClose} title="Settings" className="max-w-[720px]">
      {draft ? (
        <Tabs defaultValue="general" className="space-y-5">
          <div className="space-y-3">
            <div className="text-sm leading-6 text-secondary">
              Keep publish defaults and platform destinations in one place. Integrations gate which
              platforms get publish bundles and where browser assist opens them.
            </div>
            <TabsList>
              <TabsTrigger value="general">General</TabsTrigger>
              <TabsTrigger value="integrations">Integrations</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="general" className="space-y-6">
            <div className="space-y-2">
              <div className="text-sm font-medium text-primary">Workspace Root</div>
              <div className="flex gap-2">
                <Input
                  value={draft.outputRoot}
                  onChange={(event) => setDraft({ ...draft, outputRoot: event.target.value })}
                  placeholder="shipcut or /absolute/path"
                />
                <Button
                  variant="secondary"
                  onClick={async () => {
                    const picked = await window.shipcut.invoke('dialog:pick-folder', undefined);
                    if (picked) {
                      setDraft({ ...draft, outputRoot: picked });
                    }
                  }}
                >
                  Browse
                </Button>
              </div>
              <div className="text-sm leading-6 text-secondary">
                New jobs will write their workspace under this root. Relative paths stay inside app
                data; absolute paths let you move workspaces wherever you want.
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-sm font-medium text-primary">Long-form Target Seconds</div>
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
            </div>

            <div className="space-y-3">
              <div className="text-sm font-medium text-primary">Default Short Targets</div>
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
                Every selected short target will render for matching clip durations. Disabled
                integrations stay selectable here but will not receive publish bundles until
                re-enabled.
              </div>
            </div>

            <Card>
              <CardContent className="px-4 py-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium text-primary">Browser Assist</div>
                    <div className="mt-1 text-sm leading-6 text-secondary">
                      Automatically open enabled upload targets after publish bundles are generated.
                    </div>
                  </div>
                  <Switch
                    checked={draft.enablePublishBrowserAssist}
                    onCheckedChange={(checked) =>
                      setDraft({ ...draft, enablePublishBrowserAssist: checked })
                    }
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="integrations" className="space-y-4">
            {INTEGRATION_ORDER.map((integration) => {
              const config = draft.publishIntegrations[integration.key];

              return (
                <Card key={integration.key}>
                  <CardContent className="space-y-4 px-4 py-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="text-sm font-medium text-primary">{integration.title}</div>
                        <div className="mt-1 text-sm leading-6 text-secondary">
                          {integration.detail}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {integration.targets.map((target) => (
                            <Badge key={target}>{TARGET_LABELS[target]}</Badge>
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
                          Saved into publish metadata so you know which profile each handoff belongs
                          to.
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
                          Override the default destination if you want browser assist to land on a
                          specific channel, account, or creator dashboard.
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>

          <div className="flex flex-wrap gap-2">
            <Badge>{draft.defaultShortTargets.length} short targets enabled</Badge>
            <Badge>{enabledIntegrationCount} integrations active</Badge>
            <Badge>{draft.longformTargetSec}s long-form target</Badge>
          </div>
        </Tabs>
      ) : (
        <div className="text-sm text-secondary">Loading settings…</div>
      )}

      <ModalFooter>
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button
          onClick={() => {
            if (draft) {
              void onSave(draft);
            }
          }}
          disabled={!draft || saving}
        >
          Save Settings
        </Button>
      </ModalFooter>
    </Modal>
  );
}
