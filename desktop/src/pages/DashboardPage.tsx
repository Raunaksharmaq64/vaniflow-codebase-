import { useState } from 'react';
import {
  Check,
  Copy,
  Loader2,
  Mic,
  Save,
  ShieldCheck,
  Square,
  X,
} from 'lucide-react';
import { CompactRecordingWidget } from '../components/CompactRecordingWidget';
import { LiveWaveform } from '../components/LiveWaveform';
import { Badge, Button, InlineAlert, Kbd } from '../components/ui';
import { VaaniSculpture } from '../graphics/VaaniSculpture';
import type { ResolvedGraphicsQuality } from '../graphics/quality/graphicsQuality';
import type { useLiveVoiceRecorder } from '../hooks/useLiveVoiceRecorder';
import type { useVoiceRecorder } from '../hooks/useVoiceRecorder';
import type {
  AppSettings,
  DictationMode,
  ModelItem,
  NavPageId,
  PreferredLanguage,
} from '../types/api';

interface DashboardPageProps {
  connected: boolean;
  isDark: boolean;
  settings: AppSettings;
  graphicsQuality: ResolvedGraphicsQuality;
  recorder: ReturnType<typeof useVoiceRecorder>;
  liveRecorder?: ReturnType<typeof useLiveVoiceRecorder>;
  models: ModelItem[];
  selectedModelId: string;
  dictationMode?: DictationMode;
  onChangeDictationMode?: (mode: DictationMode) => void;
  onChangeLanguage: (lang: PreferredLanguage) => void;
  onSaveTranscript: () => Promise<void>;
  onNavigate: (page: NavPageId) => void;
}

function formatTimer(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function DashboardPage({
  connected,
  isDark,
  settings,
  graphicsQuality,
  recorder,
  liveRecorder,
  models,
  selectedModelId,
  dictationMode = 'accuracy',
  onChangeDictationMode,
  onChangeLanguage,
  onSaveTranscript,
  onNavigate,
}: DashboardPageProps) {
  const [copied, setCopied] = useState(false);
  const [savingTx, setSavingTx] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const useLive = dictationMode === 'live' && Boolean(liveRecorder);
  const isRecording = useLive
    ? liveRecorder?.status === 'RECORDING'
    : recorder.state === 'RECORDING';
  const isProcessing = useLive
    ? liveRecorder?.status === 'STARTING' || liveRecorder?.status === 'FINALIZING'
    : recorder.state === 'STOPPING' ||
      recorder.state === 'PREPROCESSING' ||
      recorder.state === 'MODEL_LOADING' ||
      recorder.state === 'QUEUED' ||
      recorder.state === 'TRANSCRIBING';
  const activeElapsed = useLive ? (liveRecorder?.elapsedSeconds ?? 0) : recorder.elapsedSeconds;
  const activeAudioLevelRef = useLive
    ? (liveRecorder?.audioLevelRef ?? recorder.audioLevelRef)
    : recorder.audioLevelRef;
  const activeTranscript = useLive ? (liveRecorder?.committedText ?? '') : recorder.transcript;
  const activeError = useLive ? (liveRecorder?.error ?? null) : recorder.error;
  const activeSupported = useLive ? Boolean(liveRecorder?.isSupported) : recorder.isSupported;

  const selectedModel = models.find((m) => m.id === selectedModelId);
  const hasAnyModel = models.some((m) => m.installed);
  const engineReady = connected && (Boolean(selectedModel?.installed) || hasAnyModel);

  const statusLabel = isRecording
    ? `${useLive ? 'Live typing' : 'Recording'} · ${formatTimer(activeElapsed)}`
    : isProcessing
      ? useLive
        ? 'Finalizing…'
        : 'Transcribing…'
      : (useLive ? liveRecorder?.status === 'COMPLETED' : recorder.state === 'COMPLETED') &&
          activeTranscript
        ? 'Ready'
        : engineReady
          ? 'Ready to dictate'
          : connected
            ? 'Voice setup needed'
            : 'Service unavailable';

  const statusTone = isRecording
    ? 'recording'
    : isProcessing
      ? 'processing'
      : engineReady
        ? 'success'
        : 'warning';

  const handleCopy = async () => {
    if (!activeTranscript) return;
    try {
      await navigator.clipboard.writeText(activeTranscript);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleSave = async () => {
    if (!recorder.transcript.trim()) return;
    setSavingTx(true);
    setSavedNotice(false);
    try {
      await onSaveTranscript();
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2000);
    } finally {
      setSavingTx(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 py-2">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[24px] font-semibold leading-tight tracking-[-0.02em] text-vf-text-primary">
            Voice typing
          </h1>
          <p className="mt-1 text-[13px] text-vf-text-secondary">
            Speak naturally in English, Hindi, or Hinglish.
          </p>
        </div>

        <Badge tone={statusTone} dot>
          {statusLabel}
        </Badge>
      </header>

      <CompactRecordingWidget
        state={useLive ? (isRecording ? 'RECORDING' : isProcessing ? 'TRANSCRIBING' : 'IDLE') : recorder.state}
        elapsedSeconds={activeElapsed}
        audioLevelRef={activeAudioLevelRef}
        onStop={() => void (useLive ? liveRecorder?.stop() : recorder.stopAndTranscribe())}
        onCancel={() => (useLive ? liveRecorder?.cancel() : recorder.cancel())}
      />

      {activeError && (
        <InlineAlert tone="error">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{activeError}</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => (useLive ? liveRecorder?.reset() : recorder.reset())}
            >
              Dismiss
            </Button>
          </div>
        </InlineAlert>
      )}

      {connected && !engineReady && !isRecording && !isProcessing && (
        <InlineAlert tone="warning">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>Download a voice engine once to begin offline dictation.</span>
            <Button variant="secondary" size="sm" onClick={() => onNavigate('settings')}>
              Open Settings
            </Button>
          </div>
        </InlineAlert>
      )}

      {/* Calm Primary Recording Stage */}
      <section
        aria-label="Voice recorder"
        className="flex flex-col items-center rounded-[12px] border border-vf-border bg-vf-surface px-5 py-7"
      >
        <div className="flex w-full items-center justify-center">
          <VaaniSculpture
            quality={graphicsQuality}
            isDark={isDark}
            audioLevelRef={activeAudioLevelRef}
            isRecording={isRecording}
            isProcessing={isProcessing}
          />
        </div>

        <div className="mt-2 mb-5 w-full max-w-[280px]">
          <LiveWaveform
            audioLevelRef={activeAudioLevelRef}
            active={isRecording}
            height={28}
          />
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {!isRecording ? (
            <Button
              variant="primary"
              size="md"
              disabled={isProcessing || !activeSupported}
              icon={
                isProcessing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Mic className="h-4 w-4" />
                )
              }
              onClick={() =>
                void (useLive ? liveRecorder?.start() : recorder.startRecording())
              }
            >
              {isProcessing ? 'Transcribing…' : 'Start recording'}
            </Button>
          ) : (
            <>
              <Button
                variant="primary"
                size="md"
                icon={<Square className="h-3.5 w-3.5 fill-current" />}
                onClick={() =>
                  void (useLive ? liveRecorder?.stop() : recorder.stopAndTranscribe())
                }
              >
                Stop recording
              </Button>
              <Button
                variant="secondary"
                size="md"
                icon={<X className="h-4 w-4" />}
                onClick={() => (useLive ? liveRecorder?.cancel() : recorder.cancel())}
              >
                Cancel
              </Button>
            </>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-vf-border pt-4 w-full text-[12px] text-vf-text-secondary">
          {onChangeDictationMode && (
            <div
              role="group"
              aria-label="Dictation mode"
              className="inline-flex rounded-[6px] border border-vf-border bg-vf-surface-elevated p-0.5"
            >
              <button
                type="button"
                aria-pressed={dictationMode === 'accuracy'}
                disabled={isRecording || isProcessing}
                onClick={() => onChangeDictationMode('accuracy')}
                className={`rounded-[4px] px-2.5 py-0.5 text-[11.5px] font-medium transition-colors duration-150 ${
                  dictationMode === 'accuracy'
                    ? 'bg-vf-accent-fill text-white'
                    : 'text-vf-text-secondary hover:text-vf-text-primary'
                }`}
              >
                Accuracy
              </button>
              <button
                type="button"
                aria-pressed={dictationMode === 'live'}
                disabled={isRecording || isProcessing}
                onClick={() => onChangeDictationMode('live')}
                className={`rounded-[4px] px-2.5 py-0.5 text-[11.5px] font-medium transition-colors duration-150 ${
                  dictationMode === 'live'
                    ? 'bg-vf-accent-fill text-white'
                    : 'text-vf-text-secondary hover:text-vf-text-primary'
                }`}
              >
                Live
              </button>
            </div>
          )}

          <span className="inline-flex items-center gap-1.5">
            <span>Shortcut</span>
            <Kbd>{settings.shortcut_hotkey}</Kbd>
          </span>

          <label className="inline-flex items-center gap-2">
            <span>Language</span>
            <select
              aria-label="Dictation language"
              value={settings.language}
              onChange={(e) => onChangeLanguage(e.target.value as PreferredLanguage)}
              className="h-7 rounded-[6px] border border-vf-border-strong bg-vf-surface-elevated px-2 text-[12px] text-vf-text-primary"
            >
              <option value="hi-en">Hinglish</option>
              <option value="en">English</option>
              <option value="hi">Hindi (हिन्दी)</option>
            </select>
          </label>

          {settings.privacy_mode && (
            <span className="inline-flex items-center gap-1 text-vf-text-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-vf-success" aria-hidden="true" />
              <span>Offline</span>
            </span>
          )}
        </div>
      </section>

      {/* Last Transcription */}
      <section aria-label="Last transcription" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[13px] font-semibold text-vf-text-primary">
            Last transcription
          </h2>
          {activeTranscript && (
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                icon={copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                onClick={() => void handleCopy()}
              >
                {copied ? 'Copied' : 'Copy'}
              </Button>
              {!useLive && (
                <Button
                  variant="ghost"
                  size="sm"
                  loading={savingTx}
                  icon={savedNotice ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
                  onClick={() => void handleSave()}
                >
                  {savedNotice ? 'Saved' : 'Save'}
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="rounded-[10px] border border-vf-border bg-vf-surface p-4">
          {activeTranscript ? (
            <textarea
              aria-label="Last transcription text"
              value={activeTranscript}
              readOnly={useLive}
              onChange={(e) => {
                if (!useLive) recorder.setTranscript(e.target.value);
              }}
              rows={4}
              className="w-full resize-y bg-transparent text-[13.5px] leading-[1.6] text-vf-text-primary outline-none"
            />
          ) : (
            <p className="text-[13px] leading-[1.5] text-vf-text-muted">
              Your latest dictation will appear here. Press{' '}
              <strong className="font-medium text-vf-text-secondary">Start recording</strong> or
              use <Kbd>{settings.shortcut_hotkey}</Kbd> anywhere on Windows.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
