import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BrowserAudioCaptureAdapter,
  type AudioCaptureAdapter,
} from '../audio/captureAdapter';
import { LiveAudioBuffer } from '../audio/liveAudioBuffer';
import type { LiveAudioTelemetry } from './useVoiceRecorder';
import type { VaaniFlowApiClient } from '../services/apiClient';
import type { InferenceProfileId, PreferredLanguage } from '../types/api';

export type LiveRecorderStatus =
  | 'IDLE'
  | 'STARTING'
  | 'RECORDING'
  | 'FINALIZING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'ERROR';

export interface UseLiveVoiceRecorderOptions {
  apiClient: VaaniFlowApiClient;
  adapter?: AudioCaptureAdapter;
  language: PreferredLanguage;
  modelId: string;
  profileId?: InferenceProfileId;
  vadEnabled?: boolean;
  segmentSeconds?: number;
  overlapSeconds?: number;
  /**
   * Called ONCE per new non-empty reconciled delta (with monotonic seq)
   * while recording continues or during final flush.
   */
  onCommitDelta?: (delta: string, seq: number, sessionId: string) => Promise<void> | void;
  onSessionCompleted?: (fullText: string, sessionId: string) => Promise<void> | void;
}

/**
 * End-to-end offline Live Typing controller.
 * Reuses AudioCaptureAdapter, sends bounded overlapping PCM segments BEFORE Stop,
 * prevents duplicate commits via committedSeqRef, and flushes remainder safely on Stop.
 */
export function useLiveVoiceRecorder({
  apiClient,
  adapter: providedAdapter,
  language,
  modelId,
  profileId = 'balanced',
  vadEnabled = true,
  onCommitDelta,
  onSessionCompleted,
}: UseLiveVoiceRecorderOptions) {
  const adapterRef = useRef<AudioCaptureAdapter>(
    providedAdapter ?? new BrowserAudioCaptureAdapter(),
  );
  const bufferRef = useRef<LiveAudioBuffer>(
    new LiveAudioBuffer({
      minSpeechSeconds: 2.0,
      pauseSeconds: 0.55,
      maxSegmentSeconds: 10.0,
      forcedOverlapSeconds: 0.35,
    }),
  );

  const [status, setStatus] = useState<LiveRecorderStatus>('IDLE');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [committedText, setCommittedText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [lastRtf, setLastRtf] = useState<number | null>(null);
  const [segmentsSent, setSegmentsSent] = useState(0);

  const audioLevelRef = useRef<LiveAudioTelemetry>({
    rms: 0,
    peakHistory: new Array<number>(48).fill(0),
  });

  const sessionIdRef = useRef<string | null>(null);
  const cancelledRef = useRef(false);
  const inflightRef = useRef<Promise<void> | null>(null);
  const drainingRef = useRef(false);
  const committedSeqsRef = useRef<Set<number>>(new Set());
  const timerRef = useRef<number | null>(null);

  const onCommitRef = useRef(onCommitDelta);
  onCommitRef.current = onCommitDelta;
  const onCompletedRef = useRef(onSessionCompleted);
  onCompletedRef.current = onSessionCompleted;

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const drainReadySegments = useCallback(
    async (forceFinal: boolean) => {
      if (drainingRef.current) {
        if (inflightRef.current) await inflightRef.current;
        if (!forceFinal) return;
      }

      const sid = sessionIdRef.current;
      if (!sid || cancelledRef.current) return;

      drainingRef.current = true;
      const run = (async () => {
        try {
          while (!cancelledRef.current) {
            const slice = bufferRef.current.takeSegment(forceFinal);
            if (!slice) break;

            setSegmentsSent((c) => c + 1);
            const resp = await apiClient.submitLiveSegment(sid, slice.wavBlob, {
              seq: slice.seq,
              sampleOffset: slice.sampleOffset,
              isFinal: slice.isFinal,
              vadFilter: vadEnabled,
            });

            if (cancelledRef.current || sessionIdRef.current !== sid) break;
            setLastRtf(resp.real_time_factor);
            setCommittedText(resp.committed_text);

            const delta = resp.delta_text.trim();
            if (delta && !committedSeqsRef.current.has(resp.seq)) {
              committedSeqsRef.current.add(resp.seq);
              await onCommitRef.current?.(delta, resp.seq, sid);
            }

            if (forceFinal) break;
          }
        } catch (err) {
          if (!cancelledRef.current) {
            setError(err instanceof Error ? err.message : 'Live transcription segment failed.');
            setStatus('ERROR');
          }
        } finally {
          drainingRef.current = false;
          inflightRef.current = null;
        }
      })();

      inflightRef.current = run;
      await run;
    },
    [apiClient, vadEnabled],
  );

  const start = useCallback(
    async (deviceId?: string) => {
      if (status === 'RECORDING' || status === 'STARTING' || status === 'FINALIZING') {
        return false;
      }
      cancelledRef.current = false;
      committedSeqsRef.current.clear();
      bufferRef.current.reset();
      setError(null);
      setCommittedText('');
      setElapsedSeconds(0);
      setSegmentsSent(0);
      setLastRtf(null);
      setStatus('STARTING');

      try {
        const session = await apiClient.createLiveSession({
          model_id: modelId,
          language,
          profile_id: profileId,
        });
        if (cancelledRef.current) {
          void apiClient.cancelLiveSession(session.id).catch(() => {});
          return false;
        }
        sessionIdRef.current = session.id;

        await adapterRef.current.start(deviceId, {
          onChunk: (pcm, sampleRate) => {
            if (cancelledRef.current) return;
            bufferRef.current.setSampleRate(sampleRate);
            bufferRef.current.push(pcm);
            if (bufferRef.current.hasReadySegment() && !drainingRef.current) {
              void drainReadySegments(false);
            }
          },
          onLevel: (sample) => {
            audioLevelRef.current.rms = sample.rms;
            const hist = audioLevelRef.current.peakHistory;
            hist.shift();
            hist.push(Math.min(1, sample.rms * 3.2));
          },
          onDeviceDisconnected: () => {
            setError('Microphone disconnected during live dictation.');
            setStatus('ERROR');
          },
        });

        setStatus('RECORDING');
        timerRef.current = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
        return true;
      } catch (err) {
        const sid = sessionIdRef.current;
        sessionIdRef.current = null;
        if (sid) void apiClient.cancelLiveSession(sid).catch(() => {});
        setError(err instanceof Error ? err.message : 'Unable to start Live Typing.');
        setStatus('ERROR');
        return false;
      }
    },
    [apiClient, drainReadySegments, language, modelId, profileId, status],
  );

  const stop = useCallback(async () => {
    const sid = sessionIdRef.current;
    if (!sid || cancelledRef.current) return;

    stopTimer();
    setStatus('FINALIZING');
    audioLevelRef.current.rms = 0;

    try {
      await adapterRef.current.stop();
    } catch {
      // Stop may report empty capture if user stopped immediately
    }

    // Flush remaining unprocessed audio before finalizing.
    await drainReadySegments(true);

    if (cancelledRef.current) return;
    try {
      const finalized = await apiClient.finalizeLiveSession(sid);
      setCommittedText(finalized.committed_text);
      setStatus('COMPLETED');
      await onCompletedRef.current?.(finalized.committed_text, sid);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to finalize Live Typing session.');
      setStatus('ERROR');
    } finally {
      sessionIdRef.current = null;
    }
  }, [apiClient, drainReadySegments, stopTimer]);

  const cancel = useCallback(() => {
    cancelledRef.current = true;
    stopTimer();
    adapterRef.current.cancel();
    bufferRef.current.reset();
    audioLevelRef.current.rms = 0;
    audioLevelRef.current.peakHistory.fill(0);

    const sid = sessionIdRef.current;
    sessionIdRef.current = null;
    if (sid) {
      void apiClient.cancelLiveSession(sid).catch(() => {});
    }
    setStatus('CANCELLED');
  }, [apiClient, stopTimer]);

  const reset = useCallback(() => {
    stopTimer();
    setError(null);
    setStatus('IDLE');
  }, [stopTimer]);

  useEffect(() => {
    const adapter = adapterRef.current;
    return () => {
      cancelledRef.current = true;
      stopTimer();
      adapter.dispose();
    };
  }, [stopTimer]);

  return {
    status,
    isSupported: adapterRef.current.isSupported(),
    elapsedSeconds,
    committedText,
    error,
    lastRtf,
    segmentsSent,
    audioLevelRef,
    start,
    stop,
    cancel,
    reset,
  };
}
