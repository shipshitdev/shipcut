import {
  DEFAULT_LONGFORM_TARGET_SEC,
  clamp,
  slugify,
  type HighlightCandidate,
  type LongformEditPlan,
  type NarrativeSection,
  type ShortEditPlan,
  type TranscriptArtifact,
  type TranscriptSegment,
} from '@shipcut/shared';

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
  const keywordScore = MOMENTUM_WORDS.reduce((acc, word) => acc + (lower.includes(word) ? 1 : 0), 0);
  const density = text.split(/\s+/).length / Math.max(durationSec, 1);
  return keywordScore * 6 + clamp(density * 8, 0, 16) + clamp(durationSec / 30, 0, 10);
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
      summary: text.slice(0, 220),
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
  return transcript.segments.filter((segment) => segment.endSec > startSec && segment.startSec < endSec);
}

export function buildHighlightCandidates(
  transcript: TranscriptArtifact,
  sections: NarrativeSection[],
): HighlightCandidate[] {
  return sections
    .flatMap((section) => {
      const durationSec = section.endSec - section.startSec;
      const windows = durationSec > 75 ? [15, 30, 60] : [15, 30];
      return windows.map((targetDuration) => {
        const endSec = Math.min(section.endSec, section.startSec + targetDuration);
        const captions = transcriptSlice(transcript, section.startSec, endSec);
        const title = `${section.title.slice(0, 56)}${targetDuration === 60 ? ' minute' : ''}`;
        return {
          id: slugify(`${section.id}-${targetDuration}`),
          startSec: section.startSec,
          endSec,
          durationSec: endSec - section.startSec,
          title,
          hook: captions[0]?.text ?? section.summary,
          score: section.score + (targetDuration === 60 ? 2 : 0),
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
  const used = new Set<string>();
  const plans: ShortEditPlan[] = [];

  for (const duration of [15, 30, 60] as const) {
    const candidate = highlights.find(
      (entry) => entry.durationSec >= duration - 4 && !used.has(entry.id),
    );
    if (!candidate) continue;
    used.add(candidate.id);
    plans.push({
      id: candidate.id,
      targetDurationSec: duration,
      title: candidate.title,
      summary: candidate.hook,
      startSec: candidate.startSec,
      endSec: Math.min(candidate.endSec, candidate.startSec + duration),
      captions: transcriptSlice(
        transcript,
        candidate.startSec,
        Math.min(candidate.endSec, candidate.startSec + duration),
      ),
    });
  }

  return plans;
}

export function buildNarrativePlan(
  title: string,
  transcript: TranscriptArtifact,
  targetDurationSec = DEFAULT_LONGFORM_TARGET_SEC,
): {
  sections: NarrativeSection[];
  highlights: HighlightCandidate[];
  longformPlan: LongformEditPlan;
  shortsPlans: ShortEditPlan[];
} {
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
