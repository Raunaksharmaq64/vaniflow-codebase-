import { useEffect, useState } from 'react';
import { Cloud, HardDriveDownload, Loader2, ShieldCheck, X } from 'lucide-react';
import { Badge, Button, InlineAlert } from './ui';
import { markVoiceSetupDismissed } from './voiceSetupStorage';
import type { VaaniFlowApiClient } from '../services/apiClient';
import type {
  AppSettingsPatch,
  DownloadJobResponse,
  ModelItem,
} from '../types/api';

interface VoiceEngineSetupModalProps {
  apiClient: VaaniFlowApiClient;
  models: ModelItem[];
  onRefreshModels: () => Promise<void>;
  onSelectModelId: (modelId: string) => void;
  onUpdateSettings: (patch: AppSettingsPatch) => Promise<void>;
  onClose: () => void;
}

const STAGE_LABEL: Record<DownloadJobResponse['status'], string> = {
  queued: 'Preparing download…',
  downloading: 'Downloading model files from Hugging Face…',
  verifying: 'Verifying model integrity…',
  completed: 'Downloaded. Loading into memory…',
  cancelled: 'Download cancelled.',
  failed: 'Download failed.',
};

export function VoiceEngineSetupModal({
  apiClient,
  models,
  onRefreshModels,
  onSelectModelId,
  onUpdateSettings,
  onClose,
}: VoiceEngineSetupModalProps) {
  const defaultChoice = models.some((m) => m.id === 'base')
    ? 'base'
    : (models[0]?.id ?? 'base');
  const [selectedModel, setSelectedModel] = useState<string>(defaultChoice);
  const [downloadJob, setDownloadJob] = useState<DownloadJobResponse | null>(null);
  const [loadingIntoMemory, setLoadingIntoMemory] = useState(false);
  const [cloudSaving, setCloudSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isBusy =
    loadingIntoMemory ||
    cloudSaving ||
    (downloadJob !== null &&
      ['queued', 'downloading', 'verifying'].includes(downloadJob.status));

  // Poll the real backend download job status (zero fabricated percentages).
  useEffect(() => {
    if (
      !downloadJob ||
      !['queued', 'downloading', 'verifying'].includes(downloadJob.status)
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const updated = await apiClient.getDownloadStatus(downloadJob.id);
          setDownloadJob(updated);

          if (updated.status === 'completed') {
            setLoadingIntoMemory(true);
            await onRefreshModels();
            await apiClient.loadModel(updated.model_id);
            await onRefreshModels();
            onSelectModelId(updated.model_id);
            await onUpdateSettings({
              privacy_mode: true,
              transcription_mode: 'local',
            });
            markVoiceSetupDismissed();
            onClose();
          } else if (updated.status === 'failed') {
            setErrorMessage(updated.error || updated.message || 'Model download failed.');
          }
        } catch (err) {
          setErrorMessage(
            err instanceof Error ? err.message : 'Unable to check download status.',
          );
          setDownloadJob((prev) => (prev ? { ...prev, status: 'failed' } : null));
        } finally {
          setLoadingIntoMemory(false);
        }
      })();
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [apiClient, downloadJob, onClose, onRefreshModels, onSelectModelId, onUpdateSettings]);

  async function handleStartOfflineSetup() {
    setErrorMessage(null);
    try {
      const job = await apiClient.startModelDownload(selectedModel);
      setDownloadJob(job);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to start model download.',
      );
    }
  }

  async function handleCancelDownload() {
    if (!downloadJob) return;
    try {
      const cancelled = await apiClient.cancelModelDownload(downloadJob.id);
      setDownloadJob(cancelled);
    } catch {
      // Keep UI responsive even if cancel races with completion
    }
  }

  async function handleSelectCloudMode() {
    setCloudSaving(true);
    setErrorMessage(null);
    try {
      await onUpdateSettings({
        privacy_mode: false,
        transcription_mode: 'cloud',
      });
      markVoiceSetupDismissed();
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to save cloud mode preference.',
      );
    } finally {
      setCloudSaving(false);
    }
  }

  function handleDismiss() {
    if (isBusy) return;
    markVoiceSetupDismissed();
    onClose();
  }

  const selectableModels =
    models.length > 0
      ? models.filter((m) => m.id === 'tiny' || m.id === 'base')
      : [
          {
            id: 'base',
            display_name: 'Whisper Base (Multilingual INT8)',
            approx_size_mb: 145,
          },
          {
            id: 'tiny',
            display_name: 'Whisper Tiny (Multilingual INT8)',
            approx_size_mb: 75,
          },
        ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-setup-title"
    >
      <div className="w-full max-w-xl rounded-[12px] border border-vf-border-strong bg-vf-surface p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-vf-border pb-4">
          <div>
            <h2
              id="voice-setup-title"
              className="font-display text-[17px] font-semibold tracking-[-0.015em] text-vf-text-primary"
            >
              Set up VaaniFlow Voice Engine
            </h2>
            <p className="mt-1 text-[12.5px] text-vf-text-secondary">
              Choose how you want to transcribe speech. You can switch anytime in Settings.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            disabled={isBusy}
            aria-label="Close setup dialog"
            className="rounded-[6px] p-1 text-vf-text-muted transition hover:bg-vf-surface-hover hover:text-vf-text-primary disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {errorMessage && (
          <div className="mt-4">
            <InlineAlert tone="error">{errorMessage}</InlineAlert>
          </div>
        )}

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {/* Option 1: Offline auto-download */}
          <div className="flex flex-col rounded-[10px] border border-vf-border-strong bg-vf-surface-elevated p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-vf-text-primary">
                <HardDriveDownload className="h-4 w-4 text-vf-accent-text" />
                <span className="text-[13px] font-semibold">Offline Mode</span>
              </div>
              <Badge tone="accent">Recommended</Badge>
            </div>
            <p className="mt-2 text-[12px] leading-[1.45] text-vf-text-secondary">
              Auto-downloads a local multilingual Whisper model once and runs privately on your PC
              with zero API cost.
            </p>

            <div className="mt-3 space-y-1.5">
              {selectableModels.map((m) => (
                <label
                  key={m.id}
                  className={`flex cursor-pointer items-center justify-between rounded-[6px] border px-2.5 py-2 text-[12px] transition ${
                    selectedModel === m.id
                      ? 'border-vf-accent bg-vf-accent-soft text-vf-text-primary'
                      : 'border-vf-border bg-vf-surface text-vf-text-secondary hover:border-vf-border-strong'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="setup-model"
                      value={m.id}
                      checked={selectedModel === m.id}
                      disabled={isBusy}
                      onChange={() => setSelectedModel(m.id)}
                      className="accent-[var(--vf-accent-fill)]"
                    />
                    <span className="font-medium capitalize">{m.id}</span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-vf-text-muted">
                    ~{m.approx_size_mb} MB
                  </span>
                </label>
              ))}
            </div>

            {downloadJob &&
              ['queued', 'downloading', 'verifying', 'completed'].includes(
                downloadJob.status,
              ) && (
                <div
                  className="mt-3 rounded-[6px] border border-vf-border bg-vf-surface px-3 py-2 text-[11.5px] text-vf-text-secondary"
                  role="status"
                  aria-live="polite"
                >
                  <div className="flex items-center gap-2 font-medium text-vf-text-primary">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-vf-accent-text" />
                    <span>{STAGE_LABEL[downloadJob.status]}</span>
                  </div>
                  <p className="mt-0.5 text-vf-text-muted">{downloadJob.message}</p>
                </div>
              )}

            <div className="mt-auto pt-4 flex items-center gap-2">
              {downloadJob &&
              ['queued', 'downloading', 'verifying'].includes(downloadJob.status) ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  onClick={() => void handleCancelDownload()}
                >
                  Cancel Download
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  className="w-full"
                  disabled={isBusy}
                  onClick={() => void handleStartOfflineSetup()}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Download &amp; Start Offline
                </Button>
              )}
            </div>
          </div>

          {/* Option 3: Online Cloud Mode */}
          <div className="flex flex-col rounded-[10px] border border-vf-border bg-vf-surface-elevated p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-vf-text-primary">
                <Cloud className="h-4 w-4 text-vf-text-secondary" />
                <span className="text-[13px] font-semibold">Online Cloud Mode</span>
              </div>
              <Badge tone="neutral">0 MB</Badge>
            </div>
            <p className="mt-2 text-[12px] leading-[1.45] text-vf-text-secondary">
              Skip local model downloads and prefer cloud STT providers (Groq Whisper / Sarvam AI).
            </p>
            <p className="mt-2 rounded-[6px] border border-vf-border bg-vf-surface px-2.5 py-2 text-[11.5px] leading-[1.4] text-vf-text-muted">
              Note: Cloud providers require API credentials and are not active in the current build
              yet. Selecting this disables Privacy Mode preference without making network calls.
            </p>
            <div className="mt-auto pt-4">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-full"
                disabled={isBusy}
                onClick={() => void handleSelectCloudMode()}
              >
                {cloudSaving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Saving…
                  </>
                ) : (
                  'Use Cloud Mode (Skip Download)'
                )}
              </Button>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-vf-border pt-3 text-[11.5px] text-vf-text-muted">
          <span>Models are stored locally in your app data folder</span>
          <button
            type="button"
            disabled={isBusy}
            onClick={handleDismiss}
            className="font-medium text-vf-text-secondary hover:text-vf-text-primary disabled:opacity-40"
          >
            Set up later
          </button>
        </div>
      </div>
    </div>
  );
}
