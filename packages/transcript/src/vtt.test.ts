import { describe, expect, it } from 'vitest';
import { parseVtt } from './vtt';

describe('parseVtt', () => {
  it('parses cues into transcript segments', () => {
    const transcript = parseVtt(
      `WEBVTT

00:00:01.000 --> 00:00:03.000
hello world

00:00:05.000 --> 00:00:06.500
second line`,
      '/repo/tmp/example.vtt',
    );

    expect(transcript.segments).toHaveLength(2);
    expect(transcript.segments[0]?.text).toBe('hello world');
    expect(transcript.segments[1]?.endSec).toBe(6.5);
  });
});
