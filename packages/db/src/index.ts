import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  createDefaultPublishIntegrations,
  DEFAULT_PUBLISH_UPLOAD_URLS,
  DEFAULT_SETTINGS,
  type HighlightCandidate,
  type JobActivityEntry,
  type JobQueueState,
  type JobTaskKind,
  type JobTaskResource,
  type JobTaskStatus,
  type LongformEditPlan,
  type NarrativeSection,
  nowIso,
  type PublishArtifact,
  type RenderArtifact,
  type ShipcutJob,
  type ShipcutJobTask,
  type ShipcutMonitorEntry,
  type ShipcutPublishIntegrations,
  type ShipcutSettings,
  type ShortEditPlan,
  type SourceInput,
  sanitizePersistedMonitorPayload,
  shipcutJobSchema,
  shipcutSettingsSchema,
  type TranscriptArtifact,
  type TranscriptSegment,
} from '@shipcut/shared';
import { migrate } from './schema';
import { asRow, asRows, transaction } from './utils';

type LegacyStoreShape = {
  jobs: ShipcutJob[];
  settings: ShipcutSettings;
};

type JobRow = {
  id: string;
  source_id: string;
  title: string;
  source_description: string | null;
  thumbnail_url: string | null;
  workspace_dir: string;
  stage: ShipcutJob['stage'];
  queue_state: ShipcutJob['queueState'];
  error: string | null;
  created_at: string;
  updated_at: string;
};

type SourceRow = {
  id: string;
  type: SourceInput['type'];
  youtube_url: string | null;
  file_path: string | null;
  created_at: string;
};

type TranscriptRow = {
  job_id: string;
  language: string;
  source: TranscriptArtifact['source'];
  source_path: string;
  created_at: string;
};

type TranscriptSegmentRow = {
  row_id: string;
  job_id: string;
  segment_id: string;
  position: number;
  start_sec: number;
  end_sec: number;
  text: string;
  words_json: string;
};

type NarrativeSectionRow = {
  row_id: string;
  job_id: string;
  section_id: string;
  position: number;
  start_sec: number;
  end_sec: number;
  title: string;
  summary: string;
  score: number;
  keywords_json: string;
};

type HighlightRow = {
  row_id: string;
  job_id: string;
  highlight_id: string;
  position: number;
  start_sec: number;
  end_sec: number;
  duration_sec: number;
  title: string;
  hook: string;
  score: number;
  captions_json: string;
};

type LongformPlanRow = {
  job_id: string;
  target_duration_sec: number;
  title: string;
  description: string;
};

type LongformSegmentRow = {
  row_id: string;
  job_id: string;
  segment_id: string;
  position: number;
  start_sec: number;
  end_sec: number;
  title: string;
};

type ShortPlanRow = {
  row_id: string;
  job_id: string;
  plan_id: string;
  position: number;
  target_duration_sec: 15 | 30 | 60;
  title: string;
  summary: string;
  start_sec: number;
  end_sec: number;
  captions_json: string;
};

type RenderRow = {
  row_id: string;
  job_id: string;
  render_id: string;
  position: number;
  kind: RenderArtifact['kind'];
  target: RenderArtifact['target'];
  output_path: string;
  duration_sec: number;
  title: string;
  description: string;
  thumbnail_text: string | null;
};

type CaptionRow = {
  row_id: string;
  job_id: string;
  render_row_id: string;
  path: string;
  created_at: string;
};

type PublishArtifactRow = {
  row_id: string;
  job_id: string;
  position: number;
  target: PublishArtifact['target'];
  upload_url: string;
  status: PublishArtifact['status'];
  artifact_path: string;
  metadata_path: string;
};

type ActivityRow = {
  row_id: string;
  job_id: string;
  activity_id: string;
  position: number;
  kind: JobActivityEntry['kind'];
  title: string;
  detail: string | null;
  created_at: string;
};

type MonitorEntryRow = {
  id: string;
  ts: string;
  type: string;
  level: ShipcutMonitorEntry['level'];
  job_id: string | null;
  payload_json: string;
};

type JobTaskRow = {
  id: string;
  job_id: string;
  kind: JobTaskKind;
  status: JobTaskStatus;
  resource: JobTaskResource;
  title: string;
  position: number;
  payload_json: string;
  error: string | null;
  process_pid: number | null;
  created_at: string;
  updated_at: string;
  started_at: string | null;
  finished_at: string | null;
};

const MAX_PERSISTED_MONITOR_ENTRIES = 5_000;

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

function isActiveQueueState(queueState: JobQueueState): boolean {
  return queueState === 'running' || queueState === 'canceling';
}

function readLegacyStore(filePath: string): LegacyStoreShape {
  if (!fs.existsSync(filePath)) {
    return { jobs: [], settings: normalizeSettings(DEFAULT_SETTINGS) };
  }

  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<LegacyStoreShape>;
  const rawSettings =
    parsed.settings && typeof parsed.settings === 'object'
      ? (parsed.settings as Partial<ShipcutSettings>)
      : DEFAULT_SETTINGS;

  return {
    jobs: Array.isArray(parsed.jobs)
      ? parsed.jobs.map((job) => {
          const legacyJob = job as Partial<ShipcutJob>;
          return shipcutJobSchema.parse({
            ...legacyJob,
            queueState: legacyJob.queueState ?? 'idle',
          });
        })
      : [],
    settings: normalizeSettings(rawSettings),
  };
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function sourceInputFromRow(row: SourceRow): SourceInput | null {
  if (row.type === 'youtube' && row.youtube_url) {
    return { type: 'youtube', url: row.youtube_url };
  }
  if (row.type === 'file' && row.file_path) {
    return { type: 'file', filePath: row.file_path };
  }
  return null;
}

function makeRowId(jobId: string, entity: string, position: number, originalId?: string): string {
  return [jobId, entity, String(position), originalId ?? 'row'].join(':');
}

function writeSetting(db: DatabaseSync, key: string, value: string): void {
  db.prepare(
    `INSERT INTO settings (key, value)
     VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  ).run(key, value);
}

function readSetting(db: DatabaseSync, key: string): string | null {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? null;
}

function deleteJobChildren(db: DatabaseSync, jobId: string): void {
  db.prepare('DELETE FROM publish_artifacts WHERE job_id = ?').run(jobId);
  db.prepare('DELETE FROM captions WHERE job_id = ?').run(jobId);
  db.prepare('DELETE FROM renders WHERE job_id = ?').run(jobId);
  db.prepare('DELETE FROM short_plans WHERE job_id = ?').run(jobId);
  db.prepare('DELETE FROM longform_segments WHERE job_id = ?').run(jobId);
  db.prepare('DELETE FROM longform_plans WHERE job_id = ?').run(jobId);
  db.prepare('DELETE FROM highlights WHERE job_id = ?').run(jobId);
  db.prepare('DELETE FROM narrative_sections WHERE job_id = ?').run(jobId);
  db.prepare('DELETE FROM transcript_segments WHERE job_id = ?').run(jobId);
  db.prepare('DELETE FROM transcripts WHERE job_id = ?').run(jobId);
  db.prepare('DELETE FROM activities WHERE job_id = ?').run(jobId);
}

function deleteJobTasks(db: DatabaseSync, jobId: string): void {
  db.prepare('DELETE FROM job_tasks WHERE job_id = ?').run(jobId);
}

function writeJobTasks(db: DatabaseSync, tasks: ShipcutJobTask[]): void {
  for (const task of tasks) {
    db.prepare(
      `INSERT INTO job_tasks
       (id, job_id, kind, status, resource, title, position, payload_json, error, process_pid, created_at, updated_at, started_at, finished_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      task.id,
      task.jobId,
      task.kind,
      task.status,
      task.resource,
      task.title,
      task.position,
      JSON.stringify(task.payload),
      task.error ?? null,
      task.processPid ?? null,
      task.createdAt,
      task.updatedAt,
      task.startedAt ?? null,
      task.finishedAt ?? null,
    );
  }
}

function writeActivities(db: DatabaseSync, job: ShipcutJob): void {
  for (const [position, entry] of job.activity.entries()) {
    db.prepare(
      `INSERT INTO activities (row_id, job_id, activity_id, position, kind, title, detail, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      makeRowId(job.id, 'activity', position, entry.id),
      job.id,
      entry.id,
      position,
      entry.kind,
      entry.title,
      entry.detail ?? null,
      entry.createdAt,
    );
  }
}

function writeTranscript(db: DatabaseSync, job: ShipcutJob): void {
  if (!job.transcript) return;

  db.prepare(
    `INSERT INTO transcripts (job_id, language, source, source_path, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(
    job.id,
    job.transcript.language,
    job.transcript.source,
    job.transcript.sourcePath,
    job.updatedAt,
  );

  for (const [position, segment] of job.transcript.segments.entries()) {
    db.prepare(
      `INSERT INTO transcript_segments
       (row_id, job_id, segment_id, position, start_sec, end_sec, text, words_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      makeRowId(job.id, 'transcript-segment', position, segment.id),
      job.id,
      segment.id,
      position,
      segment.startSec,
      segment.endSec,
      segment.text,
      JSON.stringify(segment.words),
    );
  }
}

function writeNarrativeSections(db: DatabaseSync, job: ShipcutJob): void {
  for (const [position, section] of job.sections.entries()) {
    db.prepare(
      `INSERT INTO narrative_sections
       (row_id, job_id, section_id, position, start_sec, end_sec, title, summary, score, keywords_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      makeRowId(job.id, 'section', position, section.id),
      job.id,
      section.id,
      position,
      section.startSec,
      section.endSec,
      section.title,
      section.summary,
      section.score,
      JSON.stringify(section.keywords),
    );
  }
}

function writeHighlights(db: DatabaseSync, job: ShipcutJob): void {
  for (const [position, highlight] of job.highlights.entries()) {
    db.prepare(
      `INSERT INTO highlights
       (row_id, job_id, highlight_id, position, start_sec, end_sec, duration_sec, title, hook, score, captions_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      makeRowId(job.id, 'highlight', position, highlight.id),
      job.id,
      highlight.id,
      position,
      highlight.startSec,
      highlight.endSec,
      highlight.durationSec,
      highlight.title,
      highlight.hook,
      highlight.score,
      JSON.stringify(highlight.captions),
    );
  }
}

function writeLongformPlan(db: DatabaseSync, job: ShipcutJob): void {
  if (!job.longformPlan) return;

  db.prepare(
    `INSERT INTO longform_plans (job_id, target_duration_sec, title, description)
     VALUES (?, ?, ?, ?)`,
  ).run(
    job.id,
    job.longformPlan.targetDurationSec,
    job.longformPlan.title,
    job.longformPlan.description,
  );

  for (const [position, segment] of job.longformPlan.segments.entries()) {
    db.prepare(
      `INSERT INTO longform_segments
       (row_id, job_id, segment_id, position, start_sec, end_sec, title)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      makeRowId(job.id, 'longform-segment', position, segment.id),
      job.id,
      segment.id,
      position,
      segment.startSec,
      segment.endSec,
      segment.title,
    );
  }
}

function writeShortPlans(db: DatabaseSync, job: ShipcutJob): void {
  for (const [position, plan] of job.shortsPlans.entries()) {
    db.prepare(
      `INSERT INTO short_plans
       (row_id, job_id, plan_id, position, target_duration_sec, title, summary, start_sec, end_sec, captions_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      makeRowId(job.id, 'short-plan', position, plan.id),
      job.id,
      plan.id,
      position,
      plan.targetDurationSec,
      plan.title,
      plan.summary,
      plan.startSec,
      plan.endSec,
      JSON.stringify(plan.captions),
    );
  }
}

function writeRenders(db: DatabaseSync, job: ShipcutJob): void {
  for (const [position, render] of job.renders.entries()) {
    const renderRowId = makeRowId(job.id, 'render', position, render.id);
    db.prepare(
      `INSERT INTO renders
       (row_id, job_id, render_id, position, kind, target, output_path, duration_sec, title, description, thumbnail_text)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      renderRowId,
      job.id,
      render.id,
      position,
      render.kind,
      render.target,
      render.outputPath,
      render.durationSec,
      render.title,
      render.description,
      render.thumbnailText ?? null,
    );

    if (render.captionPath) {
      db.prepare(
        `INSERT INTO captions (row_id, job_id, render_row_id, path, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      ).run(
        makeRowId(job.id, 'caption', position, render.id),
        job.id,
        renderRowId,
        render.captionPath,
        job.updatedAt,
      );
    }
  }
}

function writePublishArtifacts(db: DatabaseSync, job: ShipcutJob): void {
  for (const [position, artifact] of job.publishArtifacts.entries()) {
    db.prepare(
      `INSERT INTO publish_artifacts
       (row_id, job_id, position, target, upload_url, status, artifact_path, metadata_path)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      makeRowId(job.id, 'publish-artifact', position, artifact.target),
      job.id,
      position,
      artifact.target,
      artifact.uploadUrl,
      artifact.status,
      artifact.artifactPath,
      artifact.metadataPath,
    );
  }
}

function upsertSource(
  db: DatabaseSync,
  sourceId: string,
  source: SourceInput,
  createdAt: string,
): void {
  db.prepare(
    `INSERT INTO sources (id, type, youtube_url, file_path, created_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       type = excluded.type,
       youtube_url = excluded.youtube_url,
       file_path = excluded.file_path`,
  ).run(
    sourceId,
    source.type,
    source.type === 'youtube' ? source.url : null,
    source.type === 'file' ? source.filePath : null,
    createdAt,
  );
}

function persistJobAggregate(db: DatabaseSync, job: ShipcutJob): void {
  const existing = db.prepare('SELECT source_id FROM jobs WHERE id = ?').get(job.id) as
    | { source_id: string }
    | undefined;
  const sourceId = existing?.source_id ?? crypto.randomUUID();

  transaction(db, () => {
    upsertSource(db, sourceId, job.source, job.createdAt);

    db.prepare(
      `INSERT INTO jobs
       (id, source_id, title, source_description, thumbnail_url, workspace_dir, stage, queue_state, error, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         source_id = excluded.source_id,
         title = excluded.title,
         source_description = excluded.source_description,
         thumbnail_url = excluded.thumbnail_url,
         workspace_dir = excluded.workspace_dir,
         stage = excluded.stage,
         queue_state = excluded.queue_state,
         error = excluded.error,
         created_at = excluded.created_at,
         updated_at = excluded.updated_at`,
    ).run(
      job.id,
      sourceId,
      job.title,
      job.sourceDescription ?? null,
      job.thumbnailUrl ?? null,
      job.workspaceDir,
      job.stage,
      job.queueState,
      job.error ?? null,
      job.createdAt,
      job.updatedAt,
    );

    deleteJobChildren(db, job.id);
    writeActivities(db, job);
    writeTranscript(db, job);
    writeNarrativeSections(db, job);
    writeHighlights(db, job);
    writeLongformPlan(db, job);
    writeShortPlans(db, job);
    writeRenders(db, job);
    writePublishArtifacts(db, job);
  });
}

function importLegacyStore(db: DatabaseSync, legacyJsonPath: string): void {
  const legacy = readLegacyStore(legacyJsonPath);

  transaction(db, () => {
    writeSetting(db, 'app-settings', JSON.stringify(legacy.settings));
    writeSetting(db, 'legacy-json-imported-at', nowIso());

    for (const job of legacy.jobs) {
      persistJobAggregate(db, shipcutJobSchema.parse(job));
    }
  });

  const backupPath = `${legacyJsonPath}.bak.${nowIso().replaceAll(':', '-')}`;
  fs.renameSync(legacyJsonPath, backupPath);
}

function readTranscript(db: DatabaseSync, jobId: string): TranscriptArtifact | undefined {
  const transcriptRow = db.prepare('SELECT * FROM transcripts WHERE job_id = ?').get(jobId);
  if (!transcriptRow) return undefined;

  const row = asRow<TranscriptRow>(transcriptRow);
  const segments = asRows<TranscriptSegmentRow>(
    db
      .prepare('SELECT * FROM transcript_segments WHERE job_id = ? ORDER BY position ASC')
      .all(jobId),
  ).map<TranscriptSegment>((segment) => ({
    id: segment.segment_id,
    startSec: segment.start_sec,
    endSec: segment.end_sec,
    text: segment.text,
    words: safeJsonParse<string[]>(segment.words_json, []),
  }));

  return {
    language: row.language,
    source: row.source,
    sourcePath: row.source_path,
    segments,
  };
}

function readSections(db: DatabaseSync, jobId: string): NarrativeSection[] {
  return asRows<NarrativeSectionRow>(
    db
      .prepare('SELECT * FROM narrative_sections WHERE job_id = ? ORDER BY position ASC')
      .all(jobId),
  ).map((row) => ({
    id: row.section_id,
    startSec: row.start_sec,
    endSec: row.end_sec,
    title: row.title,
    summary: row.summary,
    score: row.score,
    keywords: safeJsonParse<string[]>(row.keywords_json, []),
  }));
}

function readHighlights(db: DatabaseSync, jobId: string): HighlightCandidate[] {
  return asRows<HighlightRow>(
    db.prepare('SELECT * FROM highlights WHERE job_id = ? ORDER BY position ASC').all(jobId),
  ).map((row) => ({
    id: row.highlight_id,
    startSec: row.start_sec,
    endSec: row.end_sec,
    durationSec: row.duration_sec,
    title: row.title,
    hook: row.hook,
    score: row.score,
    captions: safeJsonParse<TranscriptSegment[]>(row.captions_json, []),
  }));
}

function readLongformPlan(db: DatabaseSync, jobId: string): LongformEditPlan | undefined {
  const row = db.prepare('SELECT * FROM longform_plans WHERE job_id = ?').get(jobId);
  if (!row) return undefined;

  const plan = asRow<LongformPlanRow>(row);
  const segments = asRows<LongformSegmentRow>(
    db.prepare('SELECT * FROM longform_segments WHERE job_id = ? ORDER BY position ASC').all(jobId),
  ).map((segment) => ({
    id: segment.segment_id,
    startSec: segment.start_sec,
    endSec: segment.end_sec,
    title: segment.title,
  }));

  return {
    targetDurationSec: plan.target_duration_sec,
    title: plan.title,
    description: plan.description,
    segments,
  };
}

function readShortPlans(db: DatabaseSync, jobId: string): ShortEditPlan[] {
  return asRows<ShortPlanRow>(
    db.prepare('SELECT * FROM short_plans WHERE job_id = ? ORDER BY position ASC').all(jobId),
  ).map((row) => ({
    id: row.plan_id,
    targetDurationSec: row.target_duration_sec,
    title: row.title,
    summary: row.summary,
    startSec: row.start_sec,
    endSec: row.end_sec,
    captions: safeJsonParse<TranscriptSegment[]>(row.captions_json, []),
  }));
}

function readRenders(db: DatabaseSync, jobId: string): RenderArtifact[] {
  const renderRows = asRows<RenderRow>(
    db.prepare('SELECT * FROM renders WHERE job_id = ? ORDER BY position ASC').all(jobId),
  );
  const captionRows = asRows<CaptionRow>(
    db.prepare('SELECT * FROM captions WHERE job_id = ?').all(jobId),
  );
  const captionByRenderRowId = new Map(captionRows.map((row) => [row.render_row_id, row.path]));

  return renderRows.map((row) => ({
    id: row.render_id,
    kind: row.kind,
    target: row.target,
    outputPath: row.output_path,
    durationSec: row.duration_sec,
    title: row.title,
    description: row.description,
    captionPath: captionByRenderRowId.get(row.row_id),
    thumbnailText: row.thumbnail_text ?? undefined,
  }));
}

function readPublishArtifacts(db: DatabaseSync, jobId: string): PublishArtifact[] {
  return asRows<PublishArtifactRow>(
    db.prepare('SELECT * FROM publish_artifacts WHERE job_id = ? ORDER BY position ASC').all(jobId),
  ).map((row) => ({
    target: row.target,
    uploadUrl: row.upload_url,
    status: row.status,
    artifactPath: row.artifact_path,
    metadataPath: row.metadata_path,
  }));
}

function readActivities(db: DatabaseSync, jobId: string): JobActivityEntry[] {
  return asRows<ActivityRow>(
    db.prepare('SELECT * FROM activities WHERE job_id = ? ORDER BY position ASC').all(jobId),
  ).map((row) => ({
    id: row.activity_id,
    kind: row.kind,
    title: row.title,
    detail: row.detail ?? undefined,
    createdAt: row.created_at,
  }));
}

function readMonitorEntries(db: DatabaseSync, limit: number): ShipcutMonitorEntry[] {
  const safeLimit = Math.max(0, Math.floor(limit));
  if (safeLimit === 0) return [];

  return asRows<MonitorEntryRow>(
    db
      .prepare(
        `SELECT *
         FROM (
           SELECT * FROM monitor_entries
           ORDER BY ts DESC, id DESC
           LIMIT ?
         )
         ORDER BY ts ASC, id ASC`,
      )
      .all(safeLimit),
  ).map((row) => ({
    id: row.id,
    ts: row.ts,
    type: row.type,
    level: row.level,
    jobId: row.job_id ?? undefined,
    payload: safeJsonParse<Record<string, unknown>>(row.payload_json, {}),
  }));
}

function readJobTasks(db: DatabaseSync, jobId: string): ShipcutJobTask[] {
  return asRows<JobTaskRow>(
    db
      .prepare('SELECT * FROM job_tasks WHERE job_id = ? ORDER BY position ASC, created_at ASC')
      .all(jobId),
  ).map((row) => ({
    id: row.id,
    jobId: row.job_id,
    kind: row.kind,
    status: row.status,
    resource: row.resource,
    title: row.title,
    position: row.position,
    payload: safeJsonParse<Record<string, unknown>>(row.payload_json, {}),
    error: row.error ?? undefined,
    processPid: row.process_pid ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    startedAt: row.started_at ?? undefined,
    finishedAt: row.finished_at ?? undefined,
  }));
}

export class JobStore {
  private readonly db: DatabaseSync;
  private readonly dataDir: string;
  private readonly dbPath: string;

  constructor(dataDir: string) {
    ensureDir(dataDir);
    this.dataDir = dataDir;
    this.dbPath = path.join(dataDir, 'shipcut.db');
    const legacyJsonPath = path.join(dataDir, 'shipcut.db.json');
    const shouldImportLegacyJson = !fs.existsSync(this.dbPath) && fs.existsSync(legacyJsonPath);

    this.db = new DatabaseSync(this.dbPath, { enableForeignKeyConstraints: true });
    this.db.exec('PRAGMA journal_mode = WAL');
    this.db.exec('PRAGMA busy_timeout = 5000');
    migrate(this.db);

    if (shouldImportLegacyJson) {
      importLegacyStore(this.db, legacyJsonPath);
    }

    if (!readSetting(this.db, 'app-settings')) {
      writeSetting(this.db, 'app-settings', JSON.stringify(normalizeSettings(DEFAULT_SETTINGS)));
    }
  }

  close(): void {
    this.db.close();
  }

  private resolveWorkspaceRoot(): string {
    const { outputRoot } = this.getSettings();
    if (path.isAbsolute(outputRoot)) {
      return outputRoot;
    }
    return path.resolve(this.dataDir, outputRoot);
  }

  listJobs(): ShipcutJob[] {
    const rows = asRows<{ id: string }>(
      this.db.prepare('SELECT id FROM jobs ORDER BY created_at DESC').all(),
    );
    return rows.map((row) => this.getJob(row.id)).filter((job): job is ShipcutJob => job !== null);
  }

  getJob(jobId: string): ShipcutJob | null {
    const jobRow = this.db.prepare('SELECT * FROM jobs WHERE id = ?').get(jobId);
    if (!jobRow) return null;

    const row = asRow<JobRow>(jobRow);
    const sourceRow = this.db.prepare('SELECT * FROM sources WHERE id = ?').get(row.source_id);
    if (!sourceRow) return null;
    const source = sourceInputFromRow(asRow<SourceRow>(sourceRow));
    if (!source) return null;

    return {
      id: row.id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      stage: row.stage,
      queueState: row.queue_state,
      source,
      title: row.title,
      sourceDescription: row.source_description ?? undefined,
      thumbnailUrl: row.thumbnail_url ?? undefined,
      workspaceDir: row.workspace_dir,
      transcript: readTranscript(this.db, row.id),
      sections: readSections(this.db, row.id),
      highlights: readHighlights(this.db, row.id),
      longformPlan: readLongformPlan(this.db, row.id),
      shortsPlans: readShortPlans(this.db, row.id),
      renders: readRenders(this.db, row.id),
      publishArtifacts: readPublishArtifacts(this.db, row.id),
      activity: readActivities(this.db, row.id),
      error: row.error ?? undefined,
    };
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

    const job = shipcutJobSchema.parse({
      id,
      createdAt: timestamp,
      updatedAt: timestamp,
      stage: 'queued',
      queueState: 'idle',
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
    });

    persistJobAggregate(this.db, job);
    const created = this.getJob(id);
    if (!created) {
      throw new Error(`Failed to load job after insert: ${id}`);
    }
    return created;
  }

  upsertJob(job: ShipcutJob): ShipcutJob {
    const nextJob = shipcutJobSchema.parse({
      ...job,
      updatedAt: nowIso(),
    });

    persistJobAggregate(this.db, nextJob);
    const updated = this.getJob(nextJob.id);
    if (!updated) {
      throw new Error(`Failed to load job after upsert: ${nextJob.id}`);
    }
    return updated;
  }

  getSettings(): ShipcutSettings {
    return normalizeSettings(
      safeJsonParse<Partial<ShipcutSettings>>(
        readSetting(this.db, 'app-settings'),
        DEFAULT_SETTINGS,
      ),
    );
  }

  updateSettings(settings: Partial<ShipcutSettings>): ShipcutSettings {
    const nextSettings = normalizeSettings(
      shipcutSettingsSchema.parse({
        ...this.getSettings(),
        ...settings,
      }),
    );
    writeSetting(this.db, 'app-settings', JSON.stringify(nextSettings));
    return nextSettings;
  }

  listMonitorEntries(limit = 500): ShipcutMonitorEntry[] {
    return readMonitorEntries(this.db, limit);
  }

  listJobTasks(jobId: string): ShipcutJobTask[] {
    return readJobTasks(this.db, jobId);
  }

  getTask(taskId: string): ShipcutJobTask | null {
    const row = this.db.prepare('SELECT * FROM job_tasks WHERE id = ?').get(taskId);
    if (!row) return null;
    const task = asRow<JobTaskRow>(row);
    return {
      id: task.id,
      jobId: task.job_id,
      kind: task.kind,
      status: task.status,
      resource: task.resource,
      title: task.title,
      position: task.position,
      payload: safeJsonParse<Record<string, unknown>>(task.payload_json, {}),
      error: task.error ?? undefined,
      processPid: task.process_pid ?? undefined,
      createdAt: task.created_at,
      updatedAt: task.updated_at,
      startedAt: task.started_at ?? undefined,
      finishedAt: task.finished_at ?? undefined,
    };
  }

  replaceJobTasks(jobId: string, tasks: ShipcutJobTask[]): ShipcutJobTask[] {
    transaction(this.db, () => {
      deleteJobTasks(this.db, jobId);
      writeJobTasks(
        this.db,
        tasks.map((task, index) => ({
          ...task,
          jobId,
          position: index,
        })),
      );
    });

    return this.listJobTasks(jobId);
  }

  upsertTask(task: ShipcutJobTask): ShipcutJobTask {
    const nextTask: ShipcutJobTask = {
      ...task,
      updatedAt: nowIso(),
    };

    this.db
      .prepare(
        `INSERT INTO job_tasks
         (id, job_id, kind, status, resource, title, position, payload_json, error, process_pid, created_at, updated_at, started_at, finished_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           job_id = excluded.job_id,
           kind = excluded.kind,
           status = excluded.status,
           resource = excluded.resource,
           title = excluded.title,
           position = excluded.position,
           payload_json = excluded.payload_json,
           error = excluded.error,
           process_pid = excluded.process_pid,
           created_at = excluded.created_at,
           updated_at = excluded.updated_at,
           started_at = excluded.started_at,
           finished_at = excluded.finished_at`,
      )
      .run(
        nextTask.id,
        nextTask.jobId,
        nextTask.kind,
        nextTask.status,
        nextTask.resource,
        nextTask.title,
        nextTask.position,
        JSON.stringify(nextTask.payload),
        nextTask.error ?? null,
        nextTask.processPid ?? null,
        nextTask.createdAt,
        nextTask.updatedAt,
        nextTask.startedAt ?? null,
        nextTask.finishedAt ?? null,
      );

    return this.getTask(nextTask.id) ?? nextTask;
  }

  listRunnableTasks(): ShipcutJobTask[] {
    const rows = asRows<JobTaskRow>(
      this.db
        .prepare(
          `SELECT t.*
           FROM job_tasks t
           INNER JOIN jobs j ON j.id = t.job_id
           WHERE t.status = 'queued'
             AND j.queue_state = 'running'
             AND j.stage NOT IN ('completed', 'failed', 'canceled')
           ORDER BY j.created_at ASC, t.position ASC, t.created_at ASC`,
        )
        .all(),
    );

    return rows.map((row) => ({
      id: row.id,
      jobId: row.job_id,
      kind: row.kind,
      status: row.status,
      resource: row.resource,
      title: row.title,
      position: row.position,
      payload: safeJsonParse<Record<string, unknown>>(row.payload_json, {}),
      error: row.error ?? undefined,
      processPid: row.process_pid ?? undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      startedAt: row.started_at ?? undefined,
      finishedAt: row.finished_at ?? undefined,
    }));
  }

  listRunningTasks(): ShipcutJobTask[] {
    return asRows<JobTaskRow>(
      this.db
        .prepare(`SELECT * FROM job_tasks WHERE status = 'running' ORDER BY updated_at ASC`)
        .all(),
    ).map((row) => ({
      id: row.id,
      jobId: row.job_id,
      kind: row.kind,
      status: row.status,
      resource: row.resource,
      title: row.title,
      position: row.position,
      payload: safeJsonParse<Record<string, unknown>>(row.payload_json, {}),
      error: row.error ?? undefined,
      processPid: row.process_pid ?? undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      startedAt: row.started_at ?? undefined,
      finishedAt: row.finished_at ?? undefined,
    }));
  }

  claimTask(taskId: string): ShipcutJobTask | null {
    const timestamp = nowIso();
    const result = this.db
      .prepare(
        `UPDATE job_tasks
         SET status = 'running',
             updated_at = ?,
             started_at = COALESCE(started_at, ?),
             finished_at = NULL,
             error = NULL
         WHERE id = ?
           AND status = 'queued'`,
      )
      .run(timestamp, timestamp, taskId);

    if (Number(result.changes ?? 0) === 0) return null;
    return this.getTask(taskId);
  }

  updateTaskProcess(taskId: string, processPid: number | null): ShipcutJobTask | null {
    const timestamp = nowIso();
    this.db
      .prepare(
        `UPDATE job_tasks
         SET process_pid = ?,
             updated_at = ?
         WHERE id = ?`,
      )
      .run(processPid, timestamp, taskId);

    return this.getTask(taskId);
  }

  completeTask(taskId: string): ShipcutJobTask | null {
    const timestamp = nowIso();
    this.db
      .prepare(
        `UPDATE job_tasks
         SET status = 'completed',
             process_pid = NULL,
             updated_at = ?,
             finished_at = ?
         WHERE id = ?`,
      )
      .run(timestamp, timestamp, taskId);

    return this.getTask(taskId);
  }

  requeueTask(taskId: string, error?: string): ShipcutJobTask | null {
    const timestamp = nowIso();
    this.db
      .prepare(
        `UPDATE job_tasks
         SET status = 'queued',
             process_pid = NULL,
             updated_at = ?,
             started_at = NULL,
             finished_at = NULL,
             error = ?
         WHERE id = ?`,
      )
      .run(timestamp, error ?? null, taskId);

    return this.getTask(taskId);
  }

  failTask(taskId: string, error: string): ShipcutJobTask | null {
    const timestamp = nowIso();
    this.db
      .prepare(
        `UPDATE job_tasks
         SET status = 'failed',
             process_pid = NULL,
             updated_at = ?,
             finished_at = ?,
             error = ?
         WHERE id = ?`,
      )
      .run(timestamp, timestamp, error, taskId);

    return this.getTask(taskId);
  }

  cancelTask(taskId: string, error?: string): ShipcutJobTask | null {
    const timestamp = nowIso();
    this.db
      .prepare(
        `UPDATE job_tasks
         SET status = 'canceled',
             process_pid = NULL,
             updated_at = ?,
             finished_at = ?,
             error = ?
         WHERE id = ?`,
      )
      .run(timestamp, timestamp, error ?? null, taskId);

    return this.getTask(taskId);
  }

  cancelQueuedTasks(jobId: string, error = 'Canceled by user'): number {
    const result = this.db
      .prepare(
        `UPDATE job_tasks
         SET status = 'canceled',
             updated_at = ?,
             finished_at = ?,
             error = ?
         WHERE job_id = ?
           AND status = 'queued'`,
      )
      .run(nowIso(), nowIso(), error, jobId);

    return Number(result.changes ?? 0);
  }

  setJobQueueState(jobId: string, queueState: JobQueueState): ShipcutJob | null {
    const job = this.getJob(jobId);
    if (!job) return null;
    return this.upsertJob({
      ...job,
      queueState,
    });
  }

  resetJobForQueue(jobId: string, detail: string): ShipcutJob | null {
    const job = this.getJob(jobId);
    if (!job) return null;

    return this.upsertJob({
      ...job,
      stage: 'queued',
      queueState: 'running',
      transcript: undefined,
      sections: [],
      highlights: [],
      longformPlan: undefined,
      shortsPlans: [],
      renders: [],
      publishArtifacts: [],
      error: undefined,
      activity: [
        ...job.activity,
        {
          id: crypto.randomUUID(),
          kind: 'system',
          title: 'Pipeline queued',
          detail,
          createdAt: nowIso(),
        },
      ],
    });
  }

  pauseJob(jobId: string, detail: string): ShipcutJob | null {
    const job = this.getJob(jobId);
    if (!job) return null;

    return this.upsertJob({
      ...job,
      queueState: 'paused',
      activity: [
        ...job.activity,
        {
          id: crypto.randomUUID(),
          kind: 'system',
          title: 'Pipeline paused',
          detail,
          createdAt: nowIso(),
        },
      ],
    });
  }

  resumeJob(jobId: string, detail: string): ShipcutJob | null {
    const job = this.getJob(jobId);
    if (!job) return null;

    return this.upsertJob({
      ...job,
      queueState: 'running',
      activity: [
        ...job.activity,
        {
          id: crypto.randomUUID(),
          kind: 'system',
          title: 'Pipeline resumed',
          detail,
          createdAt: nowIso(),
        },
      ],
    });
  }

  requestCancelJob(jobId: string, detail: string): ShipcutJob | null {
    const job = this.getJob(jobId);
    if (!job) return null;

    return this.upsertJob({
      ...job,
      queueState: 'canceling',
      activity: [
        ...job.activity,
        {
          id: crypto.randomUUID(),
          kind: 'attention',
          title: 'Cancel requested',
          detail,
          createdAt: nowIso(),
        },
      ],
    });
  }

  finalizeCanceledJob(jobId: string, detail: string): ShipcutJob | null {
    const job = this.getJob(jobId);
    if (!job) return null;

    return this.upsertJob({
      ...job,
      stage: 'canceled',
      queueState: 'idle',
      error: undefined,
      activity: [
        ...job.activity,
        {
          id: crypto.randomUUID(),
          kind: 'attention',
          title: 'Pipeline canceled',
          detail,
          createdAt: nowIso(),
        },
      ],
    });
  }

  pruneNoisyMonitorEntries(): number {
    const result = this.db
      .prepare(
        `DELETE FROM monitor_entries
         WHERE type = 'command.output'
            OR type LIKE 'ipc.%'
            OR level = 'debug'`,
      )
      .run();

    return Number(result.changes ?? 0);
  }

  recordMonitorEntry(entry: ShipcutMonitorEntry): ShipcutMonitorEntry {
    transaction(this.db, () => {
      this.db
        .prepare(
          `INSERT INTO monitor_entries (id, ts, type, level, job_id, payload_json)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             ts = excluded.ts,
             type = excluded.type,
             level = excluded.level,
             job_id = excluded.job_id,
             payload_json = excluded.payload_json`,
        )
        .run(
          entry.id,
          entry.ts,
          entry.type,
          entry.level,
          entry.jobId ?? null,
          JSON.stringify(sanitizePersistedMonitorPayload(entry.payload)),
        );

      this.db
        .prepare(
          `DELETE FROM monitor_entries
           WHERE id IN (
             SELECT id FROM monitor_entries
             ORDER BY ts DESC, id DESC
             LIMIT -1 OFFSET ?
           )`,
        )
        .run(MAX_PERSISTED_MONITOR_ENTRIES);
    });

    return entry;
  }

  repairInterruptedJobs(
    detail = 'ShipCut closed or crashed while this queue was still running. Resume to continue from the cached workspace.',
  ): ShipcutJob[] {
    const runningTasks = this.listRunningTasks();
    const repairedTaskIds = new Set<string>();

    for (const task of runningTasks) {
      this.requeueTask(task.id, 'Recovered after app restart');
      repairedTaskIds.add(task.jobId);
    }

    const repaired: ShipcutJob[] = [];

    for (const job of this.listJobs()) {
      if (!isActiveQueueState(job.queueState) && !repairedTaskIds.has(job.id)) continue;

      repaired.push(
        this.upsertJob({
          ...job,
          queueState: 'paused',
          activity: [
            ...job.activity,
            {
              id: crypto.randomUUID(),
              kind: 'attention',
              title: 'Pipeline interrupted',
              detail,
              createdAt: nowIso(),
            },
          ],
          error: undefined,
        }),
      );
    }

    return repaired;
  }
}

let storeInstance: JobStore | null = null;
let storeDataDir: string | null = null;

export function getDatabase(dataDir: string): JobStore {
  if (storeInstance && storeDataDir === dataDir) return storeInstance;

  if (storeInstance) {
    storeInstance.close();
  }

  storeInstance = new JobStore(dataDir);
  storeDataDir = dataDir;
  return storeInstance;
}

export function closeDatabase(): void {
  if (storeInstance) {
    storeInstance.close();
    storeInstance = null;
    storeDataDir = null;
  }
}
