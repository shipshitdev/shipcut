import type { ShipcutDiagnosticsLevel } from './diagnostics';

export type SourceType = 'youtube' | 'file';

export type SourceInput = { type: 'youtube'; url: string } | { type: 'file'; filePath: string };

export enum PublishTarget {
  YouTubeLong = 'youtube-long',
  YouTubeShort = 'youtube-short',
  InstagramReel = 'instagram-reel',
  TikTok = 'tiktok',
  XTimeline = 'x-timeline',
}

export type PublishIntegrationKey = 'youtube' | 'instagram' | 'tiktok' | 'x';

export type PublishIntegrationSettings = {
  enabled: boolean;
  accountLabel: string;
  uploadUrl: string;
};

export type ShipcutPublishIntegrations = Record<PublishIntegrationKey, PublishIntegrationSettings>;

export type JobStage =
  | 'queued'
  | 'ingest'
  | 'transcript'
  | 'analysis'
  | 'render_long'
  | 'render_shorts'
  | 'publish'
  | 'completed'
  | 'canceled'
  | 'failed';

export type JobQueueState = 'idle' | 'running' | 'paused' | 'canceling';

export type JobTaskKind = 'transcript' | 'analysis' | 'render_long' | 'render_short' | 'publish';

export type JobTaskStatus = 'queued' | 'running' | 'completed' | 'failed' | 'canceled';

export type JobTaskResource = 'transcript' | 'analysis' | 'render' | 'publish';

export type ShipcutJobTask = {
  id: string;
  jobId: string;
  kind: JobTaskKind;
  status: JobTaskStatus;
  resource: JobTaskResource;
  title: string;
  position: number;
  payload: Record<string, unknown>;
  error?: string;
  processPid?: number;
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  finishedAt?: string;
};

export type TranscriptSource = 'youtube-subtitles' | 'youtube-auto-subs' | 'local-whisper';

export type TranscriptSegment = {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
  words: string[];
};

export type TranscriptArtifact = {
  language: string;
  source: TranscriptSource;
  segments: TranscriptSegment[];
  sourcePath: string;
};

export type NarrativeSection = {
  id: string;
  startSec: number;
  endSec: number;
  title: string;
  summary: string;
  score: number;
  keywords: string[];
};

export type HighlightCandidate = {
  id: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  title: string;
  hook: string;
  score: number;
  captions: TranscriptSegment[];
};

export type LongformEditSegment = {
  id: string;
  startSec: number;
  endSec: number;
  title: string;
};

export type LongformEditPlan = {
  targetDurationSec: number;
  title: string;
  description: string;
  segments: LongformEditSegment[];
};

export type ShortEditPlan = {
  id: string;
  targetDurationSec: number;
  title: string;
  summary: string;
  startSec: number;
  endSec: number;
  captions: TranscriptSegment[];
};

export type RenderArtifact = {
  id: string;
  kind: 'longform' | 'short';
  target: PublishTarget;
  outputPath: string;
  durationSec: number;
  title: string;
  description: string;
  captionPath?: string;
  thumbnailText?: string;
};

export type PublishArtifact = {
  target: PublishTarget;
  uploadUrl: string;
  status: 'ready' | 'manual';
  artifactPath: string;
  metadataPath: string;
};

export type JobActivityKind =
  | 'system'
  | 'transcript'
  | 'analysis'
  | 'render'
  | 'publish'
  | 'attention';

export type JobActivityEntry = {
  id: string;
  kind: JobActivityKind;
  title: string;
  detail?: string;
  createdAt: string;
};

export type ShipcutJob = {
  id: string;
  createdAt: string;
  updatedAt: string;
  stage: JobStage;
  queueState: JobQueueState;
  source: SourceInput;
  title: string;
  sourceDescription?: string;
  thumbnailUrl?: string;
  workspaceDir: string;
  transcript?: TranscriptArtifact;
  sections: NarrativeSection[];
  highlights: HighlightCandidate[];
  longformPlan?: LongformEditPlan;
  shortsPlans: ShortEditPlan[];
  renders: RenderArtifact[];
  publishArtifacts: PublishArtifact[];
  activity: JobActivityEntry[];
  error?: string;
};

export type ShipcutSettings = {
  outputRoot: string;
  defaultShortTargets: PublishTarget[];
  longformTargetSec: number;
  enablePublishBrowserAssist: boolean;
  publishIntegrations: ShipcutPublishIntegrations;
};

export type ShipcutSkill = {
  key: string;
  name: string;
  description: string;
  phase: string;
  schemaVersion: number;
  path: string;
  content: string;
  updatedAt: string;
};

export type ShipcutCliStatus = {
  installed: boolean;
  launcherPath: string;
  installDir: string;
  installDirInPath: boolean;
  launcherTargetPath: string;
  bunPath: string | null;
  resolvedCommandPath: string | null;
};

export type TerminalSessionInfo = {
  sessionId: string;
  cwd: string;
  shell: string;
};

export type TerminalDataEvent = {
  sessionId: string;
  data: string;
};

export type TerminalExitEvent = {
  sessionId: string;
  exitCode: number;
};

export type ShipcutMonitorEntry = {
  id: string;
  ts: string;
  type: string;
  level: ShipcutDiagnosticsLevel;
  jobId?: string;
  payload: Record<string, unknown>;
};

export type DesktopInvokeMap = {
  'jobs:list': { input: undefined; output: ShipcutJob[] };
  'jobs:get': { input: { jobId: string }; output: ShipcutJob | null };
  'jobs:create': { input: SourceInput; output: ShipcutJob };
  'jobs:run': { input: { jobId: string }; output: ShipcutJob };
  'jobs:retry': { input: { jobId: string }; output: ShipcutJob };
  'jobs:pause': { input: { jobId: string }; output: ShipcutJob };
  'jobs:resume': { input: { jobId: string }; output: ShipcutJob };
  'jobs:cancel': { input: { jobId: string }; output: ShipcutJob };
  'monitor:get': { input: { limit?: number } | undefined; output: ShipcutMonitorEntry[] };
  'settings:get': { input: undefined; output: ShipcutSettings };
  'settings:update': { input: Partial<ShipcutSettings>; output: ShipcutSettings };
  'cli:status': { input: undefined; output: ShipcutCliStatus };
  'cli:install': { input: undefined; output: ShipcutCliStatus };
  'skills:list': { input: undefined; output: ShipcutSkill[] };
  'skills:write': { input: { key: string; content: string }; output: ShipcutSkill };
  'dialog:pick-video': { input: undefined; output: string | null };
  'dialog:pick-folder': { input: undefined; output: string | null };
  'shell:open-path': { input: { path: string }; output: null };
  'shell:reveal-path': { input: { path: string }; output: null };
  'shell:open-external': { input: { url: string }; output: null };
  'terminal:open': { input: { cwd?: string }; output: TerminalSessionInfo };
  'terminal:write': { input: { sessionId: string; data: string }; output: null };
  'terminal:resize': { input: { sessionId: string; cols: number; rows: number }; output: null };
  'terminal:close': { input: { sessionId: string }; output: null };
};

export type ShipcutAPI = {
  invoke<T extends keyof DesktopInvokeMap>(
    channel: T,
    args: DesktopInvokeMap[T]['input'],
  ): Promise<DesktopInvokeMap[T]['output']>;
  onMonitorEntry(listener: (payload: ShipcutMonitorEntry) => void): () => void;
  onTerminalData(listener: (payload: TerminalDataEvent) => void): () => void;
  onTerminalExit(listener: (payload: TerminalExitEvent) => void): () => void;
};
