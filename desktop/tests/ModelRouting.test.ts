import { describe, expect, it } from 'vitest';
import { LiveAudioBuffer } from '../src/audio/liveAudioBuffer';
import { selectModelForLanguage } from '../src/services/modelRouting';
import type { ModelItem } from '../src/types/api';

function makeModel(id: string, installed: boolean): ModelItem {
  return {
    id,
    display_name: id,
    repo_id: `repo/${id}`,
    revision: 'main',
    approx_size_mb: 100,
    min_ram_gb: 2,
    multilingual: true,
    recommended: id === 'base',
    description: '',
    installed,
    active: false,
    installed_size_mb: installed ? 100 : 0,
    local_path: installed ? `D:/VaaniFlowData/models/${id}` : null,
  };
}

describe('Phase 7.4.4 — Deterministic Model Routing & Buffer Integrity', () => {
  it('routes English to small and Hinglish to hinglish-swift when installed', () => {
    const models = [
      makeModel('tiny', true),
      makeModel('base', true),
      makeModel('small', true),
      makeModel('hinglish-swift', true),
    ];
    expect(selectModelForLanguage('en', models)).toBe('small');
    expect(selectModelForLanguage('hi-en', models)).toBe('hinglish-swift');
    expect(selectModelForLanguage('hi', models)).toBe('small');
  });

  it('falls back safely when preferred model is not installed', () => {
    const withoutSwift = [makeModel('base', true), makeModel('small', true)];
    expect(selectModelForLanguage('hi-en', withoutSwift)).toBe('small');

    const onlyTiny = [makeModel('tiny', true)];
    expect(selectModelForLanguage('en', onlyTiny)).toBe('tiny');
  });

  it('preserves exact segment durations across 16k, 44.1k, and 48k sample rates', () => {
    for (const sr of [16_000, 44_100, 48_000]) {
      const buf = new LiveAudioBuffer({
        sampleRate: 16_000,
        minSpeechSeconds: 2.0,
        pauseSeconds: 0.5,
        maxSegmentSeconds: 2.0,
        forcedOverlapSeconds: 0.5,
        silenceRmsThreshold: 0.001,
      });
      buf.setSampleRate(sr);
      const tone = new Float32Array(sr * 2);
      for (let i = 0; i < tone.length; i++) {
        tone[i] = Math.sin((2 * Math.PI * 440 * i) / sr) * 0.25;
      }
      buf.push(tone);
      expect(buf.hasReadySegment()).toBe(true);
      const seg = buf.takeSegment(false);
      expect(seg).not.toBeNull();
      expect(seg?.sampleCount).toBe(sr * 2);
      expect(seg?.sampleOffset).toBe(0);
      expect(seg?.cutAtPause).toBe(false);

      // Mutating the caller's buffer must NOT affect retained forced overlap
      tone.fill(0);
      const tail = new Float32Array(Math.round(sr * 0.5));
      tail.fill(0.2);
      buf.push(tail);
      const fin = buf.takeSegment(true);
      expect(fin).not.toBeNull();
      expect(fin?.sampleCount).toBe(Math.round(sr * 1.0)); // 0.5s forced overlap + 0.5s tail
    }
  });
});
