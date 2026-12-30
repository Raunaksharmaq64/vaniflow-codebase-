import { type MutableRefObject } from 'react';
import { Loader2, Mic, Square, X } from 'lucide-react';
import type { LiveAudioTelemetry } from '../hooks/useVoiceRecorder';
import type { RecordingState } from '../types/api';
import { LiveWaveform } from './LiveWaveform';

interface CompactRecordingWidgetProps {
  state: RecordingState;
  elapsedSeconds: number;
  audioLevelRef: MutableRefObject<LiveAudioTelemetry>;
  onStop: () => void;
  onCancel: () => void;
}

function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const STATE_LABEL: Record<RecordingState, string> = {
  IDLE: 'Standby',
  REQUESTING_PERMISSION: 'Permission…',
  INITIALIZING: 'Starting…',
  RECORDING: 'Recording',
  STOPPING: 'Stopping…',
  PREPROCESSING: 'Processing…',
  MODEL_LOADING: 'Loading model…',
  QUEUED: 'Queued…',
  TRANSCRIBING: 'Transcribing…',
  COMPLETED: 'Done',
  CANCELLING: 'Cancelling…',
  CANCELLED: 'Cancelled',
  ERROR: 'Error',
};

/**
 * Reusable compact in-app recording widget (prepared for future native floating window in Phase 3).
 * Displays only when active or transcribing.
 */
export function CompactRecordingWidget({
  state,
  elapsedSeconds,
  audioLevelRef,
  onStop,
  onCancel,
}: CompactRecordingWidgetProps) {
  const isRecording = state === 'RECORDING';
  const isBusy =
    state === 'REQUESTING_PERMISSION' ||
    state === 'INITIALIZING' ||
    state === 'STOPPING' ||
    state === 'PREPROCESSING' ||
    state === 'MODEL_LOADING' ||
    state === 'QUEUED' ||
    state === 'TRANSCRIBING';

  if (state === 'IDLE' || state === 'COMPLETED' || state === 'CANCELLED') {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-3 rounded-[10px] border border-vf-border-strong bg-vf-surface-elevated px-3.5 py-2"
    >
      <div className="flex shrink-0 items-center gap-2 text-[12px] font-medium">
        {isRecording ? (
          <Mic className="h-3.5 w-3.5 text-vf-recording" aria-hidden="true" />
        ) : isBusy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-vf-processing" aria-hidden="true" />
        ) : (
          <span className="h-2 w-2 rounded-full bg-vf-error" aria-hidden="true" />
        )}
        <span className="text-vf-text-primary">{STATE_LABEL[state]}</span>
      </div>

      <div className="min-w-[80px] flex-1">
        <LiveWaveform audioLevelRef={audioLevelRef} active={isRecording} height={22} />
      </div>

      <span className="shrink-0 font-mono text-[12px] text-vf-text-secondary tabular-nums">
        {formatDuration(elapsedSeconds)}
      </span>

      {isRecording && (
        <button
          type="button"
          onClick={onStop}
          aria-label="Stop recording"
          className="inline-flex h-7 items-center gap-1 rounded-[6px] bg-vf-accent-fill px-2.5 text-[11.5px] font-medium text-white hover:bg-vf-accent-fill-hover"
        >
          <Square className="h-3 w-3 fill-current" aria-hidden="true" />
          Stop
        </button>
      )}

      <button
        type="button"
        onClick={onCancel}
        aria-label="Cancel recording"
        className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-vf-border text-vf-text-secondary hover:bg-vf-surface-hover hover:text-vf-text-primary"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
