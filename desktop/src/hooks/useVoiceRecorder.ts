import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BrowserAudioCaptureAdapter,
  type AudioCaptureAdapter,
  type AudioInputDevice,
} from '../audio/captureAdapter';
import type { VaaniFlowApiClient } from '../services/apiClient';
import type {
  InferenceProfileId,
  PreferredLanguage,
  RecordingState,
  RefinementModeId,
  TranscriptionResultData,
} from '../types/api';

export interface LiveAudioTelemetry {
  rms: number;
  peakHistory: number[];
}

export interface CaptureDiagnostics {
  durationSeconds: number;
  sampleRate: number;
  sampleCount: number;
  wavBytes: number;
  rms: number;
  peak: number;
  deviceLabel: string;
}

interface UseVoiceRecorderOptions {
  apiClient: VaaniFlowApiClient;
  adapter?: AudioCaptureAdapter;
  language: PreferredLanguage;
  modelId: string;
  profileId?: InferenceProfileId;
  refinementMode?: RefinementModeId;
  rawDiagnostic?: boolean;
  vadEnabled?: boolean;
  saveToHistory: boolean;
  onTranscriptCompleted?: (transcriptId: string | null, text: string) => void;
}

const POLL_INTERVAL_MS = 450;

export function useVoiceRecorder({
  apiClient,
  adapter: providedAdapter,
  language,
  modelId,
  profileId = 'balanced',
  refinementMode = 'clean',
  rawDiagnostic = false,
  vadEnabled = true,
  saveToHistory,
  onTranscriptCompleted,
}: UseVoiceRecorderOptions) {
  const adapterRef = useRef<AudioCaptureAdapter>(
    providedAdapter ?? new BrowserAudioCaptureAdapter(),
  );
  const [state, setState] = useState<RecordingState>('IDLE');
  const [devices, setDevices] = useState<AudioInputDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<string>('');
  const [lastResult, setLastResult] = useState<TranscriptionResultData | null>(null);
  const [lastTranscriptId, setLastTranscriptId] = useState<string | null>(null);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [lastAudioUrl, setLastAudioUrl] = useState<string | null>(null);
  const [captureDiagnostics, setCaptureDiagnostics] = useState<CaptureDiagnostics | null>(null);
  const lastAudioUrlRef = useRef<string | null>(null);

  // High-frequency audio telemetry lives in a ref (zero React re-renders per audio frame)
  const audioLevelRef = useRef<LiveAudioTelemetry>({
    rms: 0,
    peakHistory: new Array<number>(48).fill(0),
  });

  const sessionCounterRef = useRef(0);
  const activeSessionRef = useRef(0);
  const stateRef = useRef<RecordingState>('IDLE');
  const timerRef = useRef<number | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const cancelledRef = useRef(false);

  const setRecorderState = useCallback((next: RecordingState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const clearTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const resetAudioTelemetry = useCallback(() => {
    audioLevelRef.current.rms = 0;
    audioLevelRef.current.peakHistory.fill(0);
  }, []);

  const refreshDevices = useCallback(async () => {
    try {
      const list = await adapterRef.current.enumerateDevices();
      setDevices(list);
      setSelectedDeviceId((prev) => {
        if (prev && list.some((d) => d.deviceId === prev)) return prev;
        return list[0]?.deviceId ?? '';
      });
    } catch {
      // Enumeration can fail before permission grant — stay quiet
    }
  }, []);

  useEffect(() => {
    void refreshDevices();
    const adapter = adapterRef.current;
    return () => {
      cancelledRef.current = true;
      clearTimers();
      if (lastAudioUrlRef.current) {
        URL.revokeObjectURL(lastAudioUrlRef.current);
        lastAudioUrlRef.current = null;
      }
      adapter.dispose();
    };
  }, [clearTimers, refreshDevices]);

  const startRecording = useCallback(async () => {
    const cur = stateRef.current;
    if (
      cur === 'REQUESTING_PERMISSION' ||
      cur === 'INITIALIZING' ||
      cur === 'RECORDING' ||
      cur === 'STOPPING' ||
      cur === 'PREPROCESSING' ||
      cur === 'MODEL_LOADING' ||
      cur === 'QUEUED' ||
      cur === 'TRANSCRIBING'
    ) {
      return;
    }

    sessionCounterRef.current += 1;
    const sessionId = sessionCounterRef.current;
    activeSessionRef.current = sessionId;
    cancelledRef.current = false;
    setError(null);
    setElapsedSeconds(0);
    setLastResult(null);
    setActiveJobId(null);
    resetAudioTelemetry();
    setRecorderState('REQUESTING_PERMISSION');

    try {
      await adapterRef.current.start(selectedDeviceId || undefined, {
        onLevel: ({ rms }) => {
          audioLevelRef.current.rms = rms;
          const hist = audioLevelRef.current.peakHistory;
          hist.shift();
          hist.push(Math.min(1, rms * 6.5));
        },
        onDeviceDisconnected: () => {
          if (activeSessionRef.current === sessionId) {
            clearTimers();
            adapterRef.current.cancel();
            resetAudioTelemetry();
            setRecorderState('ERROR');
            setError('Microphone disconnected during recording.');
          }
        },
      });

      if (cancelledRef.current || activeSessionRef.current !== sessionId) {
        adapterRef.current.cancel();
        return;
      }

      setRecorderState('RECORDING');
      void refreshDevices();
      const started = performance.now();
      timerRef.current = window.setInterval(() => {
        setElapsedSeconds((performance.now() - started) / 1000);
      }, 200);
    } catch (err) {
      if (activeSessionRef.current !== sessionId) return;
      clearTimers();
      resetAudioTelemetry();
      const msg = err instanceof Error ? err.message : 'Unable to access microphone.';
      if (msg.toLowerCase().includes('denied') || msg.toLowerCase().includes('permission')) {
        setError('Microphone permission denied. Allow access in your browser/OS settings.');
      } else {
        setError(msg);
      }
      setRecorderState('ERROR');
    }
  }, [clearTimers, refreshDevices, resetAudioTelemetry, selectedDeviceId, setRecorderState]);

  const stopAndTranscribe = useCallback(async () => {
    if (stateRef.current !== 'RECORDING') return;
    const sessionId = activeSessionRef.current;
    clearTimers();
    setRecorderState('STOPPING');
    resetAudioTelemetry();

    try {
      const stopRes = await adapterRef.current.stop();
      if (cancelledRef.current || activeSessionRef.current !== sessionId) return;

      // Keep temporary in-memory blob URL strictly for local user audio verification
      if (lastAudioUrlRef.current) {
        URL.revokeObjectURL(lastAudioUrlRef.current);
      }
      const objUrl = URL.createObjectURL(stopRes.wavBlob);
      lastAudioUrlRef.current = objUrl;
      setLastAudioUrl(objUrl);
      setCaptureDiagnostics({
        durationSeconds: stopRes.durationSeconds,
        sampleRate: stopRes.sampleRate,
        sampleCount: stopRes.sampleCount ?? 0,
        wavBytes: stopRes.wavBlob.size,
        rms: stopRes.rms ?? 0,
        peak: stopRes.peak ?? 0,
        deviceLabel: stopRes.deviceLabel ?? 'Default Microphone',
      });

      setRecorderState('PREPROCESSING');
      const job = await apiClient.transcribeWav(stopRes.wavBlob, {
        modelId,
        language,
        vadFilter: vadEnabled,
        saveToHistory,
        sessionId: `ui-${sessionId}`,
        profileId,
        refinementMode,
        enhanceAudio: !rawDiagnostic,
        rawDiagnostic,
      });

      if (cancelledRef.current || activeSessionRef.current !== sessionId) {
        void apiClient.cancelTranscriptionJob(job.id).catch(() => {});
        return;
      }

      setActiveJobId(job.id);
      setRecorderState('QUEUED');

      const poll = async () => {
        if (cancelledRef.current || activeSessionRef.current !== sessionId) return;
        try {
          const current = await apiClient.getTranscriptionJob(job.id);
          if (cancelledRef.current || activeSessionRef.current !== sessionId) return;

          if (current.status === 'queued') {
            setRecorderState('QUEUED');
          } else if (current.status === 'model_loading') {
            setRecorderState('MODEL_LOADING');
          } else if (current.status === 'transcribing') {
            setRecorderState('TRANSCRIBING');
          } else if (current.status === 'completed' && current.result) {
            setLastResult(current.result);
            setLastTranscriptId(current.transcript_id);
            setTranscript(current.result.text);
            setActiveJobId(null);
            setRecorderState('COMPLETED');
            onTranscriptCompleted?.(current.transcript_id, current.result.text);
            return;
          } else if (current.status === 'cancelled') {
            setActiveJobId(null);
            setRecorderState('CANCELLED');
            return;
          } else if (current.status === 'failed') {
            setActiveJobId(null);
            setError(current.error || 'Local transcription failed.');
            setRecorderState('ERROR');
            return;
          }

          pollTimerRef.current = window.setTimeout(() => void poll(), POLL_INTERVAL_MS);
        } catch (err) {
          if (cancelledRef.current || activeSessionRef.current !== sessionId) return;
          setActiveJobId(null);
          setError(err instanceof Error ? err.message : 'Lost connection while transcribing.');
          setRecorderState('ERROR');
        }
      };

      pollTimerRef.current = window.setTimeout(() => void poll(), POLL_INTERVAL_MS);
    } catch (err) {
      if (activeSessionRef.current !== sessionId) return;
      setActiveJobId(null);
      setError(err instanceof Error ? err.message : 'Audio upload or transcription failed.');
      setRecorderState('ERROR');
    }
  }, [
    apiClient,
    clearTimers,
    language,
    modelId,
    onTranscriptCompleted,
    profileId,
    rawDiagnostic,
    refinementMode,
    resetAudioTelemetry,
    saveToHistory,
    setRecorderState,
    vadEnabled,
  ]);

  const cancel = useCallback(() => {
    cancelledRef.current = true;
    activeSessionRef.current += 1;
    clearTimers();
    adapterRef.current.cancel();
    resetAudioTelemetry();
    if (activeJobId) {
      void apiClient.cancelTranscriptionJob(activeJobId).catch(() => {});
      setActiveJobId(null);
    }
    setError(null);
    setElapsedSeconds(0);
    setRecorderState('CANCELLED');
  }, [activeJobId, apiClient, clearTimers, resetAudioTelemetry, setRecorderState]);

  const reset = useCallback(() => {
    clearTimers();
    resetAudioTelemetry();
    setError(null);
    setElapsedSeconds(0);
    setRecorderState('IDLE');
  }, [clearTimers, resetAudioTelemetry, setRecorderState]);

  return {
    state,
    devices,
    selectedDeviceId,
    setSelectedDeviceId,
    refreshDevices,
    elapsedSeconds,
    error,
    transcript,
    setTranscript,
    lastResult,
    lastTranscriptId,
    lastAudioUrl,
    captureDiagnostics,
    audioLevelRef,
    startRecording,
    stopAndTranscribe,
    cancel,
    reset,
    isSupported: adapterRef.current.isSupported(),
  };
}
