import { describe, expect, it } from 'vitest';
import type { TranscriptArtifact } from '@shipcut/shared';
import { buildNarrativePlan } from './index';

const transcript: TranscriptArtifact = {
  language: 'en',
  source: 'local-whisper',
  sourcePath: '/tmp/transcript.json',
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
  it('returns sections, highlights, and plans', () => {
    const result = buildNarrativePlan('Livestream title', transcript, 90);

    expect(result.sections.length).toBeGreaterThan(0);
    expect(result.highlights.length).toBeGreaterThan(0);
    expect(result.longformPlan.segments.length).toBeGreaterThan(0);
    expect(result.shortsPlans.some((plan) => plan.targetDurationSec === 30)).toBe(true);
  });
});
