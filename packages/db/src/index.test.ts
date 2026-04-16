import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { PublishTarget, type ShipcutJob } from '@shipcut/shared';
import { closeDatabase, JobStore } from './index';
import { createTempStore } from './test-helpers';

const openStores: JobStore[] = [];

afterEach(() => {
  for (const store of openStores.splice(0)) {
    store.close();
  }
  closeDatabase();
});

describe('JobStore', () => {
  it('creates, updates, and rehydrates jobs from sqlite', () => {
    const { store, dataDir } = createTempStore();
    openStores.push(store);

    const created = store.createJob(
      { type: 'youtube', url: 'https://www.youtube.com/watch?v=abc123xyz00' },
      {
        title: 'Founder story',
        description: 'A long founder narrative.',
        thumbnailUrl: 'https://img.youtube.com/example.jpg',
      },
    );

    expect(fs.existsSync(path.join(dataDir, 'shipcut.db'))).toBe(true);
    expect(created.activity).toHaveLength(1);

    const updated = store.upsertJob({
      ...created,
      stage: 'completed',
      transcript: {
        language: 'en',
        source: 'youtube-subtitles',
        sourcePath: '/repo/tmp/transcript.vtt',
        segments: [
          {
            id: 'segment-1',
            startSec: 0,
            endSec: 5,
            text: 'First segment',
            words: ['First', 'segment'],
          },
          {
            id: 'segment-2',
            startSec: 5,
            endSec: 12,
            text: 'Second segment',
            words: ['Second', 'segment'],
          },
        ],
      },
      sections: [
        {
          id: 'section-1',
          startSec: 0,
          endSec: 12,
          title: 'Opening',
          summary: 'The opening hook.',
          score: 21,
          keywords: ['opening', 'hook'],
        },
      ],
      highlights: [
        {
          id: 'highlight-1',
          startSec: 0,
          endSec: 12,
          durationSec: 12,
          title: 'Opening highlight',
          hook: 'First segment',
          score: 30,
          captions: [
            {
              id: 'segment-1',
              startSec: 0,
              endSec: 5,
              text: 'First segment',
              words: ['First', 'segment'],
            },
          ],
        },
      ],
      longformPlan: {
        targetDurationSec: 600,
        title: 'Founder story | Tight cut',
        description: 'A compact cut.',
        segments: [
          {
            id: 'section-1',
            startSec: 0,
            endSec: 12,
            title: 'Opening',
          },
        ],
      },
      shortsPlans: [
        {
          id: 'short-1',
          targetDurationSec: 30,
          title: 'Short hook',
          summary: 'A short summary.',
          startSec: 0,
          endSec: 12,
          captions: [
            {
              id: 'segment-1',
              startSec: 0,
              endSec: 5,
              text: 'First segment',
              words: ['First', 'segment'],
            },
          ],
        },
      ],
      renders: [
        {
          id: 'render-long',
          kind: 'longform',
          target: PublishTarget.YouTubeLong,
          outputPath: '/repo/tmp/long.mp4',
          durationSec: 120,
          title: 'Long cut',
          description: 'Long cut description',
          captionPath: '/repo/tmp/long.srt',
          thumbnailText: 'Founder Story',
        },
      ],
      publishArtifacts: [
        {
          target: PublishTarget.YouTubeLong,
          uploadUrl: 'https://studio.youtube.com/channel/UC/videos/upload',
          status: 'ready',
          artifactPath: '/repo/tmp/long.mp4',
          metadataPath: '/repo/tmp/long.json',
        },
      ],
      activity: [
        ...created.activity,
        {
          id: 'activity-2',
          kind: 'render',
          title: 'Rendered',
          detail: 'Done',
          createdAt: new Date('2026-04-16T12:00:00.000Z').toISOString(),
        },
      ],
    });

    expect(updated.stage).toBe('completed');
    expect(updated.transcript?.segments).toHaveLength(2);
    expect(updated.renders[0]?.captionPath).toBe('/repo/tmp/long.srt');
    expect(updated.publishArtifacts).toHaveLength(1);
    expect(updated.activity).toHaveLength(2);

    const fetched = store.getJob(created.id);
    expect(fetched).toEqual(updated);
    expect(store.listJobs().map((job) => job.id)).toEqual([created.id]);
  });

  it('persists settings as normalized sqlite state', () => {
    const { store } = createTempStore();
    openStores.push(store);

    const updated = store.updateSettings({
      outputRoot: 'data/custom-output',
      enablePublishBrowserAssist: false,
    });

    expect(updated.outputRoot).toBe('custom-output');
    expect(updated.enablePublishBrowserAssist).toBe(false);
    expect(store.getSettings()).toEqual(updated);
  });

  it('imports legacy shipcut.db.json automatically and keeps a backup', () => {
    const { dataDir } = createTempStore();

    closeDatabase();
    const legacyStore = {
      jobs: [
        {
          id: 'job-1',
          createdAt: '2026-04-16T10:00:00.000Z',
          updatedAt: '2026-04-16T10:05:00.000Z',
          stage: 'completed',
          queueState: 'idle',
          source: { type: 'file', filePath: '/repo/tmp/source.mp4' },
          title: 'Imported job',
          workspaceDir: '/repo/tmp/workspaces/job-1',
          sections: [],
          highlights: [],
          shortsPlans: [],
          renders: [],
          publishArtifacts: [],
          activity: [
            {
              id: 'activity-1',
              kind: 'system',
              title: 'Imported',
              createdAt: '2026-04-16T10:00:00.000Z',
            },
          ],
        },
      ],
      settings: {
        outputRoot: 'shipcut',
        defaultShortTargets: [
          PublishTarget.YouTubeShort,
          PublishTarget.InstagramReel,
          PublishTarget.TikTok,
        ],
        longformTargetSec: 600,
        enablePublishBrowserAssist: true,
        publishIntegrations: {
          youtube: {
            enabled: true,
            accountLabel: '',
            uploadUrl: 'https://studio.youtube.com/channel/UC/videos/upload',
          },
          instagram: {
            enabled: true,
            accountLabel: '',
            uploadUrl: 'https://www.instagram.com/',
          },
          tiktok: {
            enabled: true,
            accountLabel: '',
            uploadUrl: 'https://www.tiktok.com/upload',
          },
          x: {
            enabled: true,
            accountLabel: '',
            uploadUrl: 'https://x.com/compose/post',
          },
        },
      },
    } satisfies { jobs: ShipcutJob[]; settings: ReturnType<JobStore['getSettings']> };

    fs.writeFileSync(path.join(dataDir, 'shipcut.db.json'), JSON.stringify(legacyStore, null, 2));
    fs.rmSync(path.join(dataDir, 'shipcut.db'), { force: true });

    const importedStore = new JobStore(dataDir);
    openStores.push(importedStore);

    const importedJob = importedStore.getJob('job-1');
    expect(importedJob?.title).toBe('Imported job');
    expect(importedStore.listJobs()).toHaveLength(1);

    const remainingJsonFiles = fs
      .readdirSync(dataDir)
      .filter((entry) => entry.startsWith('shipcut.db.json'));
    expect(remainingJsonFiles.some((entry) => entry.includes('.bak.'))).toBe(true);
    expect(remainingJsonFiles).not.toContain('shipcut.db.json');
  });

  it('stores monitor history in sqlite and returns the newest window in chronological order', () => {
    const { store } = createTempStore();
    openStores.push(store);

    store.recordMonitorEntry({
      id: 'monitor-1',
      ts: '2026-04-16T17:00:00.000Z',
      type: 'pipeline.started',
      level: 'info',
      jobId: 'job-1',
      payload: { stage: 'ingest' },
    });
    store.recordMonitorEntry({
      id: 'monitor-2',
      ts: '2026-04-16T17:00:01.000Z',
      type: 'pipeline.failed',
      level: 'error',
      jobId: 'job-1',
      payload: { error: 'boom' },
    });
    store.recordMonitorEntry({
      id: 'monitor-3',
      ts: '2026-04-16T17:00:02.000Z',
      type: 'command.output',
      level: 'debug',
      jobId: 'job-1',
      payload: { text: 'stderr tail' },
    });

    const latest = store.listMonitorEntries(2);

    expect(latest).toHaveLength(2);
    expect(latest.map((entry) => entry.id)).toEqual(['monitor-2', 'monitor-3']);
    expect(latest[0]?.payload.error).toBe('boom');
    expect(latest[1]?.payload.text).toBe('stderr tail');
  });

  it('can prune noisy debug and output monitor history from sqlite', () => {
    const { store } = createTempStore();
    openStores.push(store);

    store.recordMonitorEntry({
      id: 'monitor-event',
      ts: '2026-04-16T17:00:00.000Z',
      type: 'pipeline.started',
      level: 'info',
      jobId: 'job-1',
      payload: {},
    });
    store.recordMonitorEntry({
      id: 'monitor-output',
      ts: '2026-04-16T17:00:01.000Z',
      type: 'command.output',
      level: 'debug',
      jobId: 'job-1',
      payload: { text: 'frame=1' },
    });
    store.recordMonitorEntry({
      id: 'monitor-ipc',
      ts: '2026-04-16T17:00:02.000Z',
      type: 'ipc.completed',
      level: 'info',
      payload: { channel: 'jobs:list' },
    });

    expect(store.pruneNoisyMonitorEntries()).toBe(2);
    expect(store.listMonitorEntries(10).map((entry) => entry.id)).toEqual(['monitor-event']);
  });

  it('sanitizes persisted monitor payloads before writing them to sqlite', () => {
    const { store } = createTempStore();
    openStores.push(store);

    store.recordMonitorEntry({
      id: 'monitor-large',
      ts: '2026-04-16T17:00:00.000Z',
      type: 'pipeline.failed',
      level: 'error',
      jobId: 'job-1',
      payload: {
        error: 'x'.repeat(10_000),
      },
    });

    const [entry] = store.listMonitorEntries(1);
    expect(entry?.id).toBe('monitor-large');
    expect(typeof entry?.payload.error).toBe('string');
    expect(String(entry?.payload.error)).toContain('[truncated');
  });

  it('repairs interrupted in-flight jobs without touching queued work', () => {
    const { store } = createTempStore();
    openStores.push(store);

    const queued = store.createJob({ type: 'file', filePath: '/repo/tmp/queued.mp4' });
    const running = store.createJob({ type: 'file', filePath: '/repo/tmp/running.mp4' });

    const runningJob = store.upsertJob({
      ...running,
      stage: 'transcript',
      queueState: 'running',
      activity: [
        ...running.activity,
        {
          id: 'activity-running',
          kind: 'transcript',
          title: 'Resolving transcript',
          detail: 'In progress',
          createdAt: '2026-04-16T12:00:00.000Z',
        },
      ],
    });
    store.upsertTask({
      id: 'task-running',
      jobId: runningJob.id,
      kind: 'transcript',
      status: 'running',
      resource: 'transcript',
      title: 'Resolve transcript',
      position: 0,
      payload: {},
      createdAt: '2026-04-16T12:00:00.000Z',
      updatedAt: '2026-04-16T12:00:00.000Z',
      startedAt: '2026-04-16T12:00:00.000Z',
    });

    const repaired = store.repairInterruptedJobs('Recovered from crash');

    expect(repaired).toHaveLength(1);
    expect(repaired[0]?.id).toBe(running.id);
    expect(store.getJob(queued.id)?.stage).toBe('queued');
    expect(store.getJob(running.id)?.stage).toBe('transcript');
    expect(store.getJob(running.id)?.queueState).toBe('paused');
    expect(store.getJob(running.id)?.error).toBeUndefined();
    expect(store.getJob(running.id)?.activity.at(-1)).toMatchObject({
      kind: 'attention',
      title: 'Pipeline interrupted',
      detail: 'Recovered from crash',
    });
    expect(store.getTask('task-running')?.status).toBe('queued');
    expect(store.getTask('task-running')?.error).toBe('Recovered after app restart');
  });
});
