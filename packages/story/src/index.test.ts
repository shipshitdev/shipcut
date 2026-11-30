import type { TranscriptArtifact } from '@shipcut/shared';
import { describe, expect, it } from 'vitest';
import { buildNarrativePlan } from './index';

const transcript: TranscriptArtifact = {
  language: 'en',
  source: 'local-whisper',
  sourcePath: '/repo/tmp/transcript.json',
  segments: [
    {
      id: '1',
      startSec: 0,
      endSec: 10,
      text: 'This is the story about a big mistake we made and why it mattered.',
      words: [],
    },
    {
      id: '2',
      startSec: 12,
      endSec: 28,
      text: 'The lesson changed our product and created growth.',
      words: [],
    },
    {
      id: '3',
      startSec: 40,
      endSec: 70,
      text: 'Here is the exact process that worked and the result it produced.',
      words: [],
    },
    {
      id: '4',
      startSec: 72,
      endSec: 110,
      text: 'This final section works as a self-contained short clip with payoff.',
      words: [],
    },
  ],
};

describe('buildNarrativePlan', () => {
  it('returns sections, highlights, and plans without codex', async () => {
    const result = await buildNarrativePlan('Livestream title', transcript, 90);

    expect(result.sections.length).toBeGreaterThan(0);
    expect(result.highlights.length).toBeGreaterThan(0);
    expect(result.longformPlan.segments.length).toBeGreaterThan(0);
    expect(result.shortsPlans.length).toBeGreaterThan(0);
  });

  it('uses codex output when a runner is provided', async () => {
    const result = await buildNarrativePlan('Livestream title', transcript, 300, {
      repoRoot: '/repo',
      codexRunner: async () => ({
        sections: [
          {
            startSec: 0,
            endSec: 28,
            title: 'Opening mistake',
            summary: 'A strong opening about the initial mistake.',
            keywords: ['mistake', 'lesson'],
            score: 92,
          },
        ],
        highlights: [
          {
            startSec: 0,
            endSec: 40,
            title: 'Big mistake',
            hook: 'This is the story about a big mistake we made',
            score: 95,
          },
        ],
        longformSegments: [
          {
            startSec: 0,
            endSec: 110,
            title: 'Main arc',
          },
        ],
        shorts: [
          {
            startSec: 0,
            endSec: 40,
            title: 'Short 1',
            summary: 'Summary 1',
            targetDurationSec: 40,
            score: 90,
          },
          {
            startSec: 12,
            endSec: 70,
            title: 'Short 2',
            summary: 'Summary 2',
            targetDurationSec: 58,
            score: 88,
          },
          {
            startSec: 40,
            endSec: 70,
            title: 'Short 3',
            summary: 'Summary 3',
            targetDurationSec: 30,
            score: 86,
          },
          {
            startSec: 40,
            endSec: 110,
            title: 'Short 4',
            summary: 'Summary 4',
            targetDurationSec: 60,
            score: 84,
          },
          {
            startSec: 72,
            endSec: 110,
            title: 'Short 5',
            summary: 'Summary 5',
            targetDurationSec: 38,
            score: 82,
          },
        ],
      }),
    });

    expect(result.sections[0]?.title).toBe('Opening mistake');
    expect(result.longformPlan.title).toContain('Codex');
    expect(result.shortsPlans).toHaveLength(5);
    expect(result.shortsPlans[0]?.targetDurationSec).toBe(40);
  });
});
