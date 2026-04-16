import { PublishTarget } from './types';
import { z } from 'zod';

export const sourceInputSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('youtube'),
    url: z.url(),
  }),
  z.object({
    type: z.literal('file'),
    filePath: z.string().min(1),
  }),
]);

export const transcriptSegmentSchema = z.object({
  id: z.string(),
  startSec: z.number().nonnegative(),
  endSec: z.number().nonnegative(),
  text: z.string(),
  words: z.array(z.string()),
});

export const transcriptArtifactSchema = z.object({
  language: z.string(),
  source: z.enum(['youtube-subtitles', 'youtube-auto-subs', 'local-whisper']),
  segments: z.array(transcriptSegmentSchema),
  sourcePath: z.string(),
});

export const narrativeSectionSchema = z.object({
  id: z.string(),
  startSec: z.number().nonnegative(),
  endSec: z.number().nonnegative(),
  title: z.string(),
  summary: z.string(),
  score: z.number(),
  keywords: z.array(z.string()),
});

export const highlightCandidateSchema = z.object({
  id: z.string(),
  startSec: z.number().nonnegative(),
  endSec: z.number().nonnegative(),
  durationSec: z.number().positive(),
  title: z.string(),
  hook: z.string(),
  score: z.number(),
  captions: z.array(transcriptSegmentSchema),
});

export const longformEditSegmentSchema = z.object({
  id: z.string(),
  startSec: z.number().nonnegative(),
  endSec: z.number().nonnegative(),
  title: z.string(),
});

export const longformEditPlanSchema = z.object({
  targetDurationSec: z.number().positive(),
  title: z.string(),
  description: z.string(),
  segments: z.array(longformEditSegmentSchema),
});

export const shortEditPlanSchema = z.object({
  id: z.string(),
  targetDurationSec: z.number().int().positive(),
  title: z.string(),
  summary: z.string(),
  startSec: z.number().nonnegative(),
  endSec: z.number().nonnegative(),
  captions: z.array(transcriptSegmentSchema),
});

export const renderArtifactSchema = z.object({
  id: z.string(),
  kind: z.enum(['longform', 'short']),
  target: z.nativeEnum(PublishTarget),
  outputPath: z.string(),
  durationSec: z.number().positive(),
  title: z.string(),
  description: z.string(),
  captionPath: z.string().optional(),
  thumbnailText: z.string().optional(),
});

export const publishArtifactSchema = z.object({
  target: z.nativeEnum(PublishTarget),
  uploadUrl: z.url(),
  status: z.enum(['ready', 'manual']),
  artifactPath: z.string(),
  metadataPath: z.string(),
});

export const jobActivityEntrySchema = z.object({
  id: z.string(),
  kind: z.enum(['system', 'transcript', 'analysis', 'render', 'publish', 'attention']),
  title: z.string(),
  detail: z.string().optional(),
  createdAt: z.string(),
});

export const shipcutJobSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  stage: z.enum([
    'queued',
    'ingest',
    'transcript',
    'analysis',
    'render_long',
    'render_shorts',
    'publish',
    'completed',
    'canceled',
    'failed',
  ]),
  queueState: z.enum(['idle', 'running', 'paused', 'canceling']),
  source: sourceInputSchema,
  title: z.string(),
  sourceDescription: z.string().optional(),
  thumbnailUrl: z.url().optional(),
  workspaceDir: z.string(),
  transcript: transcriptArtifactSchema.optional(),
  sections: z.array(narrativeSectionSchema),
  highlights: z.array(highlightCandidateSchema),
  longformPlan: longformEditPlanSchema.optional(),
  shortsPlans: z.array(shortEditPlanSchema),
  renders: z.array(renderArtifactSchema),
  publishArtifacts: z.array(publishArtifactSchema),
  activity: z.array(jobActivityEntrySchema).default([]),
  error: z.string().optional(),
});

export const shipcutSettingsSchema = z.object({
  outputRoot: z.string(),
  defaultShortTargets: z.array(z.nativeEnum(PublishTarget)),
  longformTargetSec: z.number().positive(),
  enablePublishBrowserAssist: z.boolean(),
  publishIntegrations: z.object({
    youtube: z.object({
      enabled: z.boolean(),
      accountLabel: z.string(),
      uploadUrl: z.url(),
    }),
    instagram: z.object({
      enabled: z.boolean(),
      accountLabel: z.string(),
      uploadUrl: z.url(),
    }),
    tiktok: z.object({
      enabled: z.boolean(),
      accountLabel: z.string(),
      uploadUrl: z.url(),
    }),
    x: z.object({
      enabled: z.boolean(),
      accountLabel: z.string(),
      uploadUrl: z.url(),
    }),
  }),
});
