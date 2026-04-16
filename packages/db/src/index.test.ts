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
        sourcePath: '/tmp/transcript.vtt',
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
          outputPath: '/tmp/long.mp4',
          durationSec: 120,
          title: 'Long cut',
          description: 'Long cut description',
          captionPath: '/tmp/long.srt',
          thumbnailText: 'Founder Story',
        },
      ],
      publishArtifacts: [
        {
          target: PublishTarget.YouTubeLong,
          uploadUrl: 'https://studio.youtube.com/channel/UC/videos/upload',
          status: 'ready',
          artifactPath: '/tmp/long.mp4',
          metadataPath: '/tmp/long.json',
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
    expect(updated.renders[0]?.captionPath).toBe('/tmp/long.srt');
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
          source: { type: 'file', filePath: '/tmp/source.mp4' },
          title: 'Imported job',
          workspaceDir: '/tmp/workspaces/job-1',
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
});
