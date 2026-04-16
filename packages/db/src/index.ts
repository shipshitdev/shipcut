import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_SETTINGS,
  DEFAULT_PUBLISH_UPLOAD_URLS,
  createDefaultPublishIntegrations,
  nowIso,
  shipcutJobSchema,
  shipcutSettingsSchema,
  type ShipcutJob,
  type ShipcutPublishIntegrations,
  type ShipcutSettings,
  type SourceInput,
} from '@shipcut/shared';

type StoreShape = {
  jobs: ShipcutJob[];
  settings: ShipcutSettings;
};

function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}

function extractYoutubeVideoId(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');

    if (host === 'youtu.be') {
      return parsed.pathname.split('/').filter(Boolean)[0] ?? null;
    }

    if (host === 'youtube.com' || host.endsWith('.youtube.com')) {
      const queryId = parsed.searchParams.get('v');
      if (queryId) return queryId;

      const segments = parsed.pathname.split('/').filter(Boolean);
      if (segments[0] === 'shorts' || segments[0] === 'embed' || segments[0] === 'live') {
        return segments[1] ?? null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

function normalizeOutputRoot(outputRoot: string): string {
  const trimmed = outputRoot.trim();
  if (!trimmed) return DEFAULT_SETTINGS.outputRoot;
  if (path.isAbsolute(trimmed)) return trimmed;
  return trimmed.replace(/^data[\\/]+/, '');
}

function normalizePublishIntegrations(
  integrations?: Partial<ShipcutPublishIntegrations>,
): ShipcutPublishIntegrations {
  const defaults = createDefaultPublishIntegrations();

  return {
    youtube: {
      enabled: integrations?.youtube?.enabled ?? defaults.youtube.enabled,
      accountLabel: integrations?.youtube?.accountLabel?.trim() ?? defaults.youtube.accountLabel,
      uploadUrl: integrations?.youtube?.uploadUrl?.trim() || DEFAULT_PUBLISH_UPLOAD_URLS.youtube,
    },
    instagram: {
      enabled: integrations?.instagram?.enabled ?? defaults.instagram.enabled,
      accountLabel:
        integrations?.instagram?.accountLabel?.trim() ?? defaults.instagram.accountLabel,
      uploadUrl:
        integrations?.instagram?.uploadUrl?.trim() || DEFAULT_PUBLISH_UPLOAD_URLS.instagram,
    },
    tiktok: {
      enabled: integrations?.tiktok?.enabled ?? defaults.tiktok.enabled,
      accountLabel: integrations?.tiktok?.accountLabel?.trim() ?? defaults.tiktok.accountLabel,
      uploadUrl: integrations?.tiktok?.uploadUrl?.trim() || DEFAULT_PUBLISH_UPLOAD_URLS.tiktok,
    },
    x: {
      enabled: integrations?.x?.enabled ?? defaults.x.enabled,
      accountLabel: integrations?.x?.accountLabel?.trim() ?? defaults.x.accountLabel,
      uploadUrl: integrations?.x?.uploadUrl?.trim() || DEFAULT_PUBLISH_UPLOAD_URLS.x,
    },
  };
}

function normalizeSettings(settings: Partial<ShipcutSettings>): ShipcutSettings {
  return shipcutSettingsSchema.parse({
    ...DEFAULT_SETTINGS,
    ...settings,
    outputRoot: normalizeOutputRoot(settings.outputRoot ?? DEFAULT_SETTINGS.outputRoot),
    publishIntegrations: normalizePublishIntegrations(settings.publishIntegrations),
  });
}

function readStore(filePath: string): StoreShape {
  if (!fs.existsSync(filePath)) {
    return { jobs: [], settings: normalizeSettings(DEFAULT_SETTINGS) };
  }

  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<StoreShape>;
  const rawSettings =
    parsed.settings && typeof parsed.settings === 'object'
      ? (parsed.settings as Partial<ShipcutSettings>)
      : DEFAULT_SETTINGS;

  return {
    jobs: Array.isArray(parsed.jobs)
      ? parsed.jobs.map((job) => shipcutJobSchema.parse(job))
      : [],
    settings: normalizeSettings(rawSettings),
  };
}

export class JobStore {
  private readonly filePath: string;
  private store: StoreShape;

  constructor(dataDir: string) {
    ensureDir(dataDir);
    this.filePath = path.join(dataDir, 'shipcut.db.json');
    this.store = readStore(this.filePath);
    this.flush();
  }

  private flush(): void {
    fs.writeFileSync(this.filePath, JSON.stringify(this.store, null, 2));
  }

  listJobs(): ShipcutJob[] {
    return [...this.store.jobs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  getJob(jobId: string): ShipcutJob | null {
    return this.store.jobs.find((job) => job.id === jobId) ?? null;
  }

  private resolveWorkspaceRoot(): string {
    const { outputRoot } = this.store.settings;
    if (path.isAbsolute(outputRoot)) {
      return outputRoot;
    }
    return path.resolve(path.dirname(this.filePath), outputRoot);
  }

  createJob(
    source: SourceInput,
    metadata?: {
      title?: string | null;
      description?: string | null;
      thumbnailUrl?: string | null;
      videoId?: string | null;
    },
  ): ShipcutJob {
    const timestamp = nowIso();
    const id = crypto.randomUUID();
    const title =
      source.type === 'youtube'
        ? metadata?.title?.trim() ||
          metadata?.videoId?.trim() ||
          extractYoutubeVideoId(source.url) ||
          source.url.replace(/^https?:\/\//, '')
        : path.basename(source.filePath);
    const workspaceDir = path.join(this.resolveWorkspaceRoot(), id);
    ensureDir(workspaceDir);

    const job: ShipcutJob = {
      id,
      createdAt: timestamp,
      updatedAt: timestamp,
      stage: 'queued',
      source,
      title,
      sourceDescription: metadata?.description?.trim() || undefined,
      thumbnailUrl: metadata?.thumbnailUrl?.trim() || undefined,
      workspaceDir,
      sections: [],
      highlights: [],
      shortsPlans: [],
      renders: [],
      publishArtifacts: [],
      activity: [
        {
          id: crypto.randomUUID(),
          kind: 'system',
          title: 'Source created',
          detail: source.type === 'youtube' ? source.url : source.filePath,
          createdAt: timestamp,
        },
      ],
    };

    this.store.jobs.push(job);
    this.flush();
    return job;
  }

  upsertJob(job: ShipcutJob): ShipcutJob {
    const nextJob = {
      ...job,
      updatedAt: nowIso(),
    };
    const index = this.store.jobs.findIndex((entry) => entry.id === nextJob.id);
    if (index === -1) {
      this.store.jobs.push(shipcutJobSchema.parse(nextJob));
    } else {
      this.store.jobs[index] = shipcutJobSchema.parse(nextJob);
    }
    this.flush();
    return nextJob;
  }

  getSettings(): ShipcutSettings {
    return this.store.settings;
  }

  updateSettings(settings: Partial<ShipcutSettings>): ShipcutSettings {
    this.store.settings = normalizeSettings(
      shipcutSettingsSchema.parse({
        ...this.store.settings,
        ...settings,
      }),
    );
    this.flush();
    return this.store.settings;
  }
}

let storeInstance: JobStore | null = null;

export function getDatabase(dataDir: string): JobStore {
  if (!storeInstance) {
    storeInstance = new JobStore(dataDir);
  }
  return storeInstance;
}

export function closeDatabase(): void {
  storeInstance = null;
}
