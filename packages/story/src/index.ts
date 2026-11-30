import fs from 'node:fs';
import path from 'node:path';
import {
  clamp,
  DEFAULT_LONGFORM_TARGET_SEC,
  diagnosticErrorPayload,
  emitDiagnostic,
  type HighlightCandidate,
  type LongformEditPlan,
  type NarrativeSection,
  type ShipcutDiagnosticsSink,
  type ShortEditPlan,
  slugify,
  type TranscriptArtifact,
  type TranscriptSegment,
} from '@shipcut/shared';
import { runCommand } from './command';

const MOMENTUM_WORDS = [
  'because',
  'problem',
  'mistake',
  'lesson',
  'result',
  'ship',
  'growth',
  'failed',
  'worked',
  'story',
  'important',
  'secret',
  'break',
];

const SHORTS_PLAN_COUNT = 5;

type NarrativePlan = {
  sections: NarrativeSection[];
  highlights: HighlightCandidate[];
  longformPlan: LongformEditPlan;
  shortsPlans: ShortEditPlan[];
};

type SectionSpec = {
  startSec: number;
  endSec: number;
  title: string;
  summary: string;
  keywords?: string[];
  score?: number;
};

type HighlightSpec = {
  startSec: number;
  endSec: number;
  title: string;
  hook: string;
  score?: number;
};

type ShortSpec = {
  startSec: number;
  endSec: number;
  title: string;
  summary: string;
  targetDurationSec: number;
  score?: number;
};

type CodexNarrativeResponse = {
  sections: SectionSpec[];
  highlights: HighlightSpec[];
  longformSegments: Array<{
    startSec: number;
    endSec: number;
    title: string;
  }>;
  shorts: ShortSpec[];
};

type BuildNarrativePlanOptions = {
  repoRoot?: string;
  workspaceDir?: string;
  diagnostics?: ShipcutDiagnosticsSink;
  codexRunner?: (input: {
    title: string;
    transcript: TranscriptArtifact;
    targetDurationSec: number;
    repoRoot: string;
    workspaceDir?: string;
    diagnostics?: ShipcutDiagnosticsSink;
  }) => Promise<CodexNarrativeResponse>;
};

function summarizeSegments(segments: TranscriptSegment[]): string {
  return segments
    .map((segment) => segment.text)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractKeywords(text: string): string[] {
  const counts = new Map<string, number>();
  for (const word of text.toLowerCase().split(/[^a-z0-9]+/)) {
    if (!word || word.length < 4) continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([word]) => word);
}

function scoreText(text: string, durationSec: number): number {
  const lower = text.toLowerCase();
  const keywordScore = MOMENTUM_WORDS.reduce(
    (acc, word) => acc + (lower.includes(word) ? 1 : 0),
    0,
  );
  const density = text.split(/\s+/).length / Math.max(durationSec, 1);
  return keywordScore * 6 + clamp(density * 8, 0, 16) + clamp(durationSec / 30, 0, 10);
}

function dedupeByRange<T extends { startSec: number; endSec: number }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = `${item.startSec}:${item.endSec}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function rangesOverlap(
  left: { startSec: number; endSec: number },
  right: { startSec: number; endSec: number },
): boolean {
  return left.startSec < right.endSec && right.startSec < left.endSec;
}

export function buildNarrativeSections(transcript: TranscriptArtifact): NarrativeSection[] {
  const sections: NarrativeSection[] = [];
  let bucket: TranscriptSegment[] = [];

  const flush = () => {
    if (bucket.length === 0) return;
    const startSec = bucket[0]!.startSec;
    const endSec = bucket[bucket.length - 1]!.endSec;
    const text = summarizeSegments(bucket);
    const titleWords = text.split(/\s+/).slice(0, 7).join(' ');
    sections.push({
      id: slugify(`${startSec}-${titleWords}`),
      startSec,
      endSec,
      title: titleWords || `Section ${sections.length + 1}`,
      summary: text.slice(0, 320),
      score: scoreText(text, endSec - startSec),
      keywords: extractKeywords(text),
    });
    bucket = [];
  };

  for (const segment of transcript.segments) {
    const previous = bucket[bucket.length - 1];
    const gap = previous ? segment.startSec - previous.endSec : 0;
    if (bucket.length > 0 && gap > 4) {
      flush();
    }
    bucket.push(segment);
    if (bucket.length >= 8 || summarizeSegments(bucket).length > 420) {
      flush();
    }
  }

  flush();
  return sections;
}

function transcriptSlice(
  transcript: TranscriptArtifact,
  startSec: number,
  endSec: number,
): TranscriptSegment[] {
  return transcript.segments.filter(
    (segment) => segment.endSec > startSec && segment.startSec < endSec,
  );
}

export function buildHighlightCandidates(
  transcript: TranscriptArtifact,
  sections: NarrativeSection[],
): HighlightCandidate[] {
  return sections
    .flatMap((section) => {
      const durationSec = section.endSec - section.startSec;
      const windows = durationSec > 90 ? [30, 45, 60] : [30, 45];
      return windows.map((targetDuration) => {
        const endSec = Math.min(section.endSec, section.startSec + targetDuration);
        const captions = transcriptSlice(transcript, section.startSec, endSec);
        const title = `${section.title.slice(0, 56)}${targetDuration >= 60 ? ' minute' : ''}`;
        return {
          id: slugify(`${section.id}-${targetDuration}`),
          startSec: section.startSec,
          endSec,
          durationSec: endSec - section.startSec,
          title,
          hook: captions[0]?.text ?? section.summary,
          score: section.score + clamp(targetDuration / 15, 0, 6),
          captions,
        };
      });
    })
    .sort((a, b) => b.score - a.score);
}

export function buildLongformPlan(
  title: string,
  sections: NarrativeSection[],
  targetDurationSec = DEFAULT_LONGFORM_TARGET_SEC,
): LongformEditPlan {
  const chosen: LongformEditPlan['segments'] = [];
  let total = 0;

  for (const section of [...sections].sort((a, b) => b.score - a.score)) {
    const duration = section.endSec - section.startSec;
    if (total >= targetDurationSec && chosen.length >= 3) break;
    chosen.push({
      id: section.id,
      startSec: section.startSec,
      endSec: section.endSec,
      title: section.title,
    });
    total += duration;
  }

  chosen.sort((a, b) => a.startSec - b.startSec);

  return {
    targetDurationSec,
    title: `${title} | Tight cut`,
    description:
      'Auto-condensed from the source transcript. Dead air reduced, sections stitched, and audio cleaned for upload.',
    segments: chosen,
  };
}

export function buildShortPlans(
  transcript: TranscriptArtifact,
  highlights: HighlightCandidate[],
): ShortEditPlan[] {
  const plans: ShortEditPlan[] = [];

  for (const candidate of highlights) {
    if (plans.length >= SHORTS_PLAN_COUNT) break;
    if (plans.some((plan) => rangesOverlap(plan, candidate))) continue;

    const targetDurationSec = clamp(Math.round(candidate.durationSec), 30, 60);
    const endSec = Math.min(candidate.endSec, candidate.startSec + targetDurationSec);
    const captions = transcriptSlice(transcript, candidate.startSec, endSec);
    if (captions.length === 0) continue;

    plans.push({
      id: slugify(`${candidate.id}-${plans.length + 1}`),
      targetDurationSec,
      title: candidate.title,
      summary: candidate.hook,
      startSec: captions[0]!.startSec,
      endSec: captions[captions.length - 1]!.endSec,
      captions,
    });
  }

  return plans;
}

export function buildHeuristicNarrativePlan(
  title: string,
  transcript: TranscriptArtifact,
  targetDurationSec = DEFAULT_LONGFORM_TARGET_SEC,
): NarrativePlan {
  const sections = buildNarrativeSections(transcript);
  const highlights = buildHighlightCandidates(transcript, sections);
  const longformPlan = buildLongformPlan(title, sections, targetDurationSec);
  const shortsPlans = buildShortPlans(transcript, highlights);

  return {
    sections,
    highlights,
    longformPlan,
    shortsPlans,
  };
}

function loadSkillContract(repoRoot: string, skillDir: string): string {
  return fs.readFileSync(path.join(repoRoot, 'skills', skillDir, 'SKILL.md'), 'utf8');
}

function createRepoTempDir(repoRoot: string, prefix: string): string {
  const tempRoot = path.join(repoRoot, 'tmp');
  fs.mkdirSync(tempRoot, { recursive: true });
  return fs.mkdtempSync(path.join(tempRoot, prefix));
}

function codexResponseSchema(): Record<string, unknown> {
  return {
    type: 'object',
    additionalProperties: false,
    required: ['sections', 'highlights', 'longformSegments', 'shorts'],
    properties: {
      sections: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['startSec', 'endSec', 'title', 'summary', 'keywords', 'score'],
          properties: {
            startSec: { type: 'number' },
            endSec: { type: 'number' },
            title: { type: 'string' },
            summary: { type: 'string' },
            keywords: { type: 'array', items: { type: 'string' } },
            score: { type: 'number' },
          },
        },
      },
      highlights: {
        type: 'array',
        minItems: SHORTS_PLAN_COUNT,
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['startSec', 'endSec', 'title', 'hook', 'score'],
          properties: {
            startSec: { type: 'number' },
            endSec: { type: 'number' },
            title: { type: 'string' },
            hook: { type: 'string' },
            score: { type: 'number' },
          },
        },
      },
      longformSegments: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['startSec', 'endSec', 'title'],
          properties: {
            startSec: { type: 'number' },
            endSec: { type: 'number' },
            title: { type: 'string' },
          },
        },
      },
      shorts: {
        type: 'array',
        minItems: SHORTS_PLAN_COUNT,
        maxItems: SHORTS_PLAN_COUNT,
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['startSec', 'endSec', 'title', 'summary', 'targetDurationSec', 'score'],
          properties: {
            startSec: { type: 'number' },
            endSec: { type: 'number' },
            title: { type: 'string' },
            summary: { type: 'string' },
            targetDurationSec: {
              type: 'integer',
              minimum: 30,
              maximum: 60,
            },
            score: { type: 'number' },
          },
        },
      },
    },
  };
}

async function runCodexNarrativeAnalysis(input: {
  title: string;
  transcript: TranscriptArtifact;
  targetDurationSec: number;
  repoRoot: string;
  workspaceDir?: string;
  diagnostics?: ShipcutDiagnosticsSink;
}): Promise<CodexNarrativeResponse> {
  const tempDir = createRepoTempDir(input.repoRoot, 'shipcut-codex-');

  try {
    const schemaPath = path.join(tempDir, 'schema.json');
    const outputPath = path.join(tempDir, 'output.json');
    fs.writeFileSync(schemaPath, JSON.stringify(codexResponseSchema(), null, 2));

    const storySkill = loadSkillContract(input.repoRoot, 'story-analysis');
    const longformSkill = loadSkillContract(input.repoRoot, 'longform-edit-plan');
    const shortsSkill = loadSkillContract(input.repoRoot, 'shorts-selection');

    const prompt = [
      "You are ShipCut's transcript analysis engine.",
      'Do not run shell commands. Do not edit files. Return only JSON matching the schema.',
      '',
      'Contracts:',
      storySkill,
      '',
      longformSkill,
      '',
      shortsSkill,
      '',
      `Hard requirements:`,
      `- Build one long-form cut targeting about ${input.targetDurationSec} seconds.`,
      `- Return exactly ${SHORTS_PLAN_COUNT} short clips.`,
      `- Every short clip must be between 30 and 60 seconds long.`,
      `- Shorts must work as vertical short-form videos and as X thread embeds.`,
      '- Use only the transcript provided below.',
      '- Keep sections chronological and non-overlapping.',
      '- Prefer clips with a cold open, payoff, and clean cut boundaries.',
      '',
      `Source title: ${input.title}`,
      '',
      'Transcript:',
      JSON.stringify(
        {
          language: input.transcript.language,
          source: input.transcript.source,
          segments: input.transcript.segments.map((segment) => ({
            id: segment.id,
            startSec: segment.startSec,
            endSec: segment.endSec,
            text: segment.text,
          })),
        },
        null,
        2,
      ),
    ].join('\n');

    await runCommand(
      'codex',
      [
        'exec',
        '--skip-git-repo-check',
        '--sandbox',
        'read-only',
        '--color',
        'never',
        '--output-schema',
        schemaPath,
        '--output-last-message',
        outputPath,
        '-C',
        input.repoRoot,
        '-',
      ],
      input.repoRoot,
      input.diagnostics,
      prompt,
    );

    const output = JSON.parse(fs.readFileSync(outputPath, 'utf8')) as CodexNarrativeResponse;

    if (input.workspaceDir) {
      const analysisDir = path.join(input.workspaceDir, 'analysis');
      fs.mkdirSync(analysisDir, { recursive: true });
      fs.writeFileSync(path.join(analysisDir, 'codex-plan.json'), JSON.stringify(output, null, 2));
    }

    return output;
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

function normalizeSectionFromSpec(
  transcript: TranscriptArtifact,
  spec: SectionSpec,
  fallbackIndex: number,
): NarrativeSection | null {
  const captions = transcriptSlice(transcript, spec.startSec, spec.endSec);
  if (captions.length === 0) return null;

  const startSec = captions[0]!.startSec;
  const endSec = captions[captions.length - 1]!.endSec;
  const text = summarizeSegments(captions);
  const title = spec.title.trim() || `Section ${fallbackIndex + 1}`;
  const keywords = (spec.keywords ?? []).map((keyword) => keyword.trim()).filter(Boolean);

  return {
    id: slugify(`${startSec}-${title}`),
    startSec,
    endSec,
    title,
    summary: spec.summary.trim() || text.slice(0, 320),
    score: clamp(spec.score ?? scoreText(text, endSec - startSec), 0, 100),
    keywords: keywords.length > 0 ? keywords.slice(0, 6) : extractKeywords(text),
  };
}

function normalizeHighlightFromSpec(
  transcript: TranscriptArtifact,
  spec: HighlightSpec,
): HighlightCandidate | null {
  const captions = transcriptSlice(transcript, spec.startSec, spec.endSec);
  if (captions.length === 0) return null;

  const startSec = captions[0]!.startSec;
  const endSec = captions[captions.length - 1]!.endSec;
  const hook = spec.hook.trim() || captions[0]!.text;

  return {
    id: slugify(`${startSec}-${spec.title}`),
    startSec,
    endSec,
    durationSec: endSec - startSec,
    title: spec.title.trim() || hook.slice(0, 48),
    hook,
    score: clamp(spec.score ?? scoreText(summarizeSegments(captions), endSec - startSec), 0, 100),
    captions,
  };
}

function normalizeShortFromSpec(
  transcript: TranscriptArtifact,
  spec: ShortSpec,
  index: number,
): ShortEditPlan | null {
  const captions = transcriptSlice(transcript, spec.startSec, spec.endSec);
  if (captions.length === 0) return null;

  const startSec = captions[0]!.startSec;
  const endSec = captions[captions.length - 1]!.endSec;
  const durationSec = endSec - startSec;
  if (durationSec < 20) return null;

  const title = spec.title.trim() || `Short ${index + 1}`;
  return {
    id: slugify(`${startSec}-${title}-${index + 1}`),
    targetDurationSec: clamp(Math.round(spec.targetDurationSec || durationSec), 30, 60),
    title,
    summary: spec.summary.trim() || captions[0]!.text,
    startSec,
    endSec,
    captions,
  };
}

function normalizeLongformPlan(
  title: string,
  transcript: TranscriptArtifact,
  targetDurationSec: number,
  specs: Array<{ startSec: number; endSec: number; title: string }>,
): LongformEditPlan | null {
  const segments = dedupeByRange(
    specs
      .map((spec) => {
        const captions = transcriptSlice(transcript, spec.startSec, spec.endSec);
        if (captions.length === 0) return null;
        return {
          id: slugify(`${captions[0]!.startSec}-${spec.title}`),
          startSec: captions[0]!.startSec,
          endSec: captions[captions.length - 1]!.endSec,
          title: spec.title.trim() || captions[0]!.text.slice(0, 64),
        };
      })
      .filter((segment): segment is LongformEditPlan['segments'][number] => Boolean(segment)),
  ).sort((left, right) => left.startSec - right.startSec);

  if (segments.length === 0) return null;

  return {
    targetDurationSec,
    title: `${title} | Codex cut`,
    description:
      'Condensed from the source transcript with Codex CLI selecting the strongest beats and stitch order.',
    segments,
  };
}

function mergeWithFallback(
  codexPlans: ShortEditPlan[],
  fallbackPlans: ShortEditPlan[],
): ShortEditPlan[] {
  const merged = [...codexPlans];

  for (const plan of fallbackPlans) {
    if (merged.length >= SHORTS_PLAN_COUNT) break;
    if (merged.some((existing) => rangesOverlap(existing, plan))) continue;
    merged.push(plan);
  }

  return merged.slice(0, SHORTS_PLAN_COUNT);
}

export async function buildNarrativePlan(
  title: string,
  transcript: TranscriptArtifact,
  targetDurationSec = DEFAULT_LONGFORM_TARGET_SEC,
  options: BuildNarrativePlanOptions = {},
): Promise<NarrativePlan> {
  const heuristic = buildHeuristicNarrativePlan(title, transcript, targetDurationSec);
  const { repoRoot, workspaceDir, diagnostics } = options;

  if (!repoRoot) {
    return heuristic;
  }

  const codexRunner = options.codexRunner ?? runCodexNarrativeAnalysis;

  try {
    const codex = await codexRunner({
      title,
      transcript,
      targetDurationSec,
      repoRoot,
      workspaceDir,
      diagnostics,
    });

    const sections = dedupeByRange(
      codex.sections
        .map((spec, index) => normalizeSectionFromSpec(transcript, spec, index))
        .filter((section): section is NarrativeSection => Boolean(section)),
    ).sort((left, right) => left.startSec - right.startSec);

    const highlights = dedupeByRange(
      codex.highlights
        .map((spec) => normalizeHighlightFromSpec(transcript, spec))
        .filter((highlight): highlight is HighlightCandidate => Boolean(highlight)),
    ).sort((left, right) => right.score - left.score);

    const shortsPlans = mergeWithFallback(
      codex.shorts
        .map((spec, index) => normalizeShortFromSpec(transcript, spec, index))
        .filter((plan): plan is ShortEditPlan => Boolean(plan))
        .sort((left, right) => left.startSec - right.startSec),
      heuristic.shortsPlans,
    );

    const longformPlan =
      normalizeLongformPlan(title, transcript, targetDurationSec, codex.longformSegments) ??
      heuristic.longformPlan;

    return {
      sections: sections.length > 0 ? sections : heuristic.sections,
      highlights: highlights.length > 0 ? highlights : heuristic.highlights,
      longformPlan,
      shortsPlans: shortsPlans.length > 0 ? shortsPlans : heuristic.shortsPlans,
    };
  } catch (error) {
    emitDiagnostic(diagnostics, {
      type: 'story.codex_analysis_failed',
      level: 'warn',
      payload: {
        title,
        targetDurationSec,
        workspaceDir,
        ...diagnosticErrorPayload(error),
      },
    });
    return heuristic;
  }
}
