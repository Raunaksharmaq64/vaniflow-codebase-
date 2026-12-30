import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { AudioCaptureAdapter, AudioCaptureCallbacks } from '../src/audio/captureAdapter';
import { LiveAudioBuffer } from '../src/audio/liveAudioBuffer';
import { useLiveVoiceRecorder } from '../src/hooks/useLiveVoiceRecorder';
import type { VaaniFlowApiClient } from '../src/services/apiClient';

function makeToneChunk(samples: number, amplitude = 0.2): Float32Array {
  const arr = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    arr[i] = Math.sin(i * 0.1) * amplitude;
  }
  return arr;
}

describe('Phase 7.4.5 — Pause-Aware End-to-End Live Typing', () => {
  it('cuts cleanly on natural pauses with ZERO overlap and skips pure silence', () => {
    const buf = new LiveAudioBuffer({
      sampleRate: 16_000,
      minSpeechSeconds: 2.0,
      pauseSeconds: 0.55,
      maxSegmentSeconds: 10.0,
      forcedOverlapSeconds: 0.35,
      silenceRmsThreshold: 0.01,
    });

    // Pure silence never triggers a segment before ceiling
    buf.push(new Float32Array(16_000 * 3));
    expect(buf.hasReadySegment()).toBe(false);

    // Push 2.0s speech -> NOT cut yet (no pause yet!)
    buf.push(makeToneChunk(16_000 * 2, 0.2));
    expect(buf.hasReadySegment()).toBe(false);

    // Push 0.6s trailing silence -> natural phrase boundary reached!
    buf.push(new Float32Array(Math.round(16_000 * 0.6)));
    expect(buf.hasReadySegment()).toBe(true);

    const s0 = buf.takeSegment(false);
    expect(s0).not.toBeNull();
    expect(s0?.cutAtPause).toBe(true);
    expect(s0?.seq).toBe(0);

    // Next phrase after a clean pause has ZERO overlap samples
    buf.push(makeToneChunk(4_000, 0.2));
    const s1 = buf.takeSegment(true);
    expect(s1).not.toBeNull();
    expect(s1?.seq).toBe(1);
    expect(s1?.sampleCount).toBe(4_000);
  });

  it('emits phrase segment BEFORE Stop when pause occurs, then flushes remainder', async () => {
    let callbacks: AudioCaptureCallbacks | undefined;
    const adapter: AudioCaptureAdapter = {
      isSupported: () => true,
      enumerateDevices: async () => [],
      start: vi.fn(async (_dev, cb) => {
        callbacks = cb;
      }),
      stop: vi.fn(async () => ({
        wavBlob: new Blob(),
        durationSeconds: 3,
        sampleRate: 16_000,
      })),
      cancel: vi.fn(),
      dispose: vi.fn(),
    };

    const createLiveSession = vi.fn().mockResolvedValue({
      id: 'live-pause-1',
      model_id: 'small',
      language: 'en',
      profile_id: 'balanced',
      status: 'listening',
      created_at: '',
      updated_at: '',
      last_seq: -1,
      last_sample_offset: 0,
      committed_text: '',
      pending_text: '',
      segments_processed: 0,
      error: null,
    });
    const submitLiveSegment = vi
      .fn()
      .mockResolvedValueOnce({
        session_id: 'live-pause-1',
        seq: 0,
        delta_text: 'Hello everyone, my name is Raunak Sharma.',
        committed_text: 'Hello everyone, my name is Raunak Sharma.',
        status: 'live_transcription',
        processing_duration_ms: 420,
        real_time_factor: 0.42,
      })
      .mockResolvedValueOnce({
        session_id: 'live-pause-1',
        seq: 1,
        delta_text: 'I am developing an offline voice typing app.',
        committed_text:
          'Hello everyone, my name is Raunak Sharma. I am developing an offline voice typing app.',
        status: 'completed',
        processing_duration_ms: 380,
        real_time_factor: 0.38,
      });
    const finalizeLiveSession = vi.fn().mockResolvedValue({
      id: 'live-pause-1',
      committed_text:
        'Hello everyone, my name is Raunak Sharma. I am developing an offline voice typing app.',
      status: 'completed',
    });

    const apiClient = {
      createLiveSession,
      submitLiveSegment,
      finalizeLiveSession,
      cancelLiveSession: vi.fn().mockResolvedValue({}),
    } as unknown as VaaniFlowApiClient;

    const inserted: string[] = [];
    const { result } = renderHook(() =>
      useLiveVoiceRecorder({
        apiClient,
        adapter,
        language: 'en',
        modelId: 'small',
        onCommitDelta: (d) => {
          inserted.push(d);
        },
      }),
    );

    await act(async () => {
      await result.current.start();
    });

    // 2.2s speech + 0.6s pause -> emits seq=0 BEFORE Stop!
    await act(async () => {
      callbacks?.onChunk?.(makeToneChunk(Math.round(16_000 * 2.2), 0.2), 16_000);
      callbacks?.onChunk?.(new Float32Array(Math.round(16_000 * 0.6)), 16_000);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(submitLiveSegment).toHaveBeenCalledTimes(1);
    expect(inserted).toEqual(['Hello everyone, my name is Raunak Sharma.']);

    // Speak remainder and press Stop
    await act(async () => {
      callbacks?.onChunk?.(makeToneChunk(8_000, 0.2), 16_000);
      await result.current.stop();
    });

    expect(submitLiveSegment).toHaveBeenCalledTimes(2);
    expect(inserted).toEqual([
      'Hello everyone, my name is Raunak Sharma.',
      'I am developing an offline voice typing app.',
    ]);
    expect(result.current.status).toBe('COMPLETED');
  });

  it('cancels cleanly and stops further commits', async () => {
    const adapter: AudioCaptureAdapter = {
      isSupported: () => true,
      enumerateDevices: async () => [],
      start: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn(),
      cancel: vi.fn(),
      dispose: vi.fn(),
    };
    const cancelLiveSession = vi.fn().mockResolvedValue({});
    const apiClient = {
      createLiveSession: vi.fn().mockResolvedValue({ id: 'live-cancel-2' }),
      submitLiveSegment: vi.fn(),
      finalizeLiveSession: vi.fn(),
      cancelLiveSession,
    } as unknown as VaaniFlowApiClient;

    const { result } = renderHook(() =>
      useLiveVoiceRecorder({ apiClient, adapter, language: 'en', modelId: 'small' }),
    );
    await act(async () => {
      await result.current.start();
    });
    act(() => {
      result.current.cancel();
    });

    expect(adapter.cancel).toHaveBeenCalled();
    expect(cancelLiveSession).toHaveBeenCalledWith('live-cancel-2');
    expect(result.current.status).toBe('CANCELLED');
  });
});
