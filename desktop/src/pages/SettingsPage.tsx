import { useEffect, useState } from 'react';
import { Download, Loader2, Play, Save, Square, Trash2, X } from 'lucide-react';
import {
  Badge,
  Button,
  InlineAlert,
  PageHeader,
  ToggleSwitch,
} from '../components/ui';
import type {
  GraphicsQualityMode,
  ResolvedGraphicsQuality,
} from '../graphics/quality/graphicsQuality';
import type { VaaniFlowApiClient } from '../services/apiClient';
import { validateShortcutLocal } from '../services/nativeBridge';
import type {
  AppSettings,
  AppSettingsPatch,
  DownloadJobResponse,
  ModelItem,
  NavPageId,
  PreferredLanguage,
  ThemeMode,
  TranscriptionMode,
} from '../types/api';

interface SettingsPageProps {
  apiClient: VaaniFlowApiClient;
  settings: AppSettings;
  connected: boolean;
  sessionToken: string;
  models: ModelItem[];
  activeModelId: string | null;
  freeDiskMb: number | null;
  onRefreshModels: () => Promise<void>;
  graphicsPreference: GraphicsQualityMode;
  graphicsResolved: ResolvedGraphicsQuality;
  hasWebGL: boolean;
  nativeAuthActive?: boolean;
  onChangeGraphicsPreference: (mode: GraphicsQualityMode) => void;
  onSaveSessionToken: (token: string) => void;
  onUpdateSettings: (patch: AppSettingsPatch) => Promise<void>;
  onNavigate?: (page: NavPageId) => void;
}

const CONTROL_BASE =
  'h-9 w-full rounded-[6px] border border-vf-border-strong bg-vf-surface px-3 text-[13px] text-vf-text-primary transition-colors duration-150 hover:border-vf-text-muted disabled:opacity-50';

export function SettingsPage({
  apiClient,
  settings,
  connected,
  sessionToken,
  models,
  activeModelId,
  freeDiskMb,
  onRefreshModels,
  graphicsPreference,
  graphicsResolved,
  hasWebGL,
  nativeAuthActive = false,
  onChangeGraphicsPreference,
  onSaveSessionToken,
  onUpdateSettings,
  onNavigate,
}: SettingsPageProps) {
  const [hotkey, setHotkey] = useState(settings.shortcut_hotkey);
  const [tokenInput, setTokenInput] = useState(sessionToken);
  const [saving, setSaving] = useState(false);
  const [busyModelId, setBusyModelId] = useState<string | null>(null);
  const [downloads, setDownloads] = useState<Record<string, DownloadJobResponse>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Poll any active model download jobs
  useEffect(() => {
    const active = Object.values(downloads).filter((d) =>
      ['queued', 'downloading', 'verifying'].includes(d.status),
    );
    if (active.length === 0) return;

    const timer = window.setTimeout(() => {
      void Promise.all(
        active.map(async (job) => {
          try {
            const updated = await apiClient.getDownloadStatus(job.id);
            setDownloads((prev) => ({ ...prev, [updated.model_id]: updated }));
            if (updated.status === 'completed') {
              await onRefreshModels();
            }
          } catch {
            // Keep existing status on transient error
          }
        }),
      );
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [apiClient, downloads, onRefreshModels]);

  async function applyPatch(patch: AppSettingsPatch, successText: string) {
    setSaving(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await onUpdateSettings(patch);
      setStatusMessage(successText);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  }

  async function handleStartDownload(modelId: string) {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const job = await apiClient.startModelDownload(modelId);
      setDownloads((prev) => ({ ...prev, [modelId]: job }));
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to start model download.');
    }
  }

  async function handleCancelDownload(downloadId: string, modelId: string) {
    try {
      const job = await apiClient.cancelModelDownload(downloadId);
      setDownloads((prev) => ({ ...prev, [modelId]: job }));
    } catch {
      // Ignore cancel error
    }
  }

  async function handleLoadModel(modelId: string) {
    setBusyModelId(modelId);
    setErrorMessage(null);
    try {
      await apiClient.loadModel(modelId);
      await onRefreshModels();
      setStatusMessage(`Loaded model "${modelId}" locally.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to load model.');
    } finally {
      setBusyModelId(null);
    }
  }

  async function handleUnloadModel() {
    setBusyModelId(activeModelId || 'unload');
    setErrorMessage(null);
    try {
      await apiClient.unloadModel();
      await onRefreshModels();
      setStatusMessage('Unloaded active model from memory.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to unload model.');
    } finally {
      setBusyModelId(null);
    }
  }

  async function handleDeleteModel(modelId: string) {
    if (!window.confirm(`Delete local model "${modelId}" from disk?`)) return;
    setBusyModelId(modelId);
    setErrorMessage(null);
    try {
      await apiClient.deleteModel(modelId);
      await onRefreshModels();
      setStatusMessage(`Deleted model "${modelId}".`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete model.');
    } finally {
      setBusyModelId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        actions={
          <Badge tone={connected ? 'success' : 'offline'} dot>
            {connected ? 'Synced locally' : 'Offline'}
          </Badge>
        }
      />

      {statusMessage && <InlineAlert tone="success">{statusMessage}</InlineAlert>}
      {errorMessage && <InlineAlert tone="error">{errorMessage}</InlineAlert>}

      <div className="divide-y divide-vf-border border-b border-vf-border">
        {/* Appearance */}
        <section className="grid gap-4 pb-6 md:grid-cols-12 md:gap-8">
          <div className="md:col-span-4">
            <h2 className="text-[13px] font-semibold text-vf-text-primary">Appearance</h2>
            <p className="mt-0.5 text-[12px] text-vf-text-secondary">
              Theme, language, and graphics quality.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 md:col-span-8">
            <label className="block space-y-1.5">
              <span className="text-[12px] font-medium text-vf-text-secondary">
                Application Theme
              </span>
              <select
                aria-label="Application Theme"
                value={settings.theme}
                disabled={saving}
                onChange={(e) =>
                  void applyPatch({ theme: e.target.value as ThemeMode }, 'Theme preference saved.')
                }
                className={CONTROL_BASE}
              >
                <option value="dark">Dark</option>
                <option value="light">Light</option>
                <option value="system">System</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-[12px] font-medium text-vf-text-secondary">
                Preferred Language
              </span>
              <select
                aria-label="Preferred Language"
                value={settings.language}
                disabled={saving}
                onChange={(e) =>
                  void applyPatch(
                    { language: e.target.value as PreferredLanguage },
                    'Language preference saved.',
                  )
                }
                className={CONTROL_BASE}
              >
                <option value="hi-en">Hinglish (Hindi + English)</option>
                <option value="en">English</option>
                <option value="hi">Hindi (हिन्दी)</option>
              </select>
            </label>

            <label className="block space-y-1.5 sm:col-span-2">
              <span className="flex items-center justify-between text-[12px] font-medium text-vf-text-secondary">
                <span>3D Graphics Quality</span>
                <span className="font-mono text-[11px] uppercase text-vf-text-muted">
                  Active: {graphicsResolved}
                  {!hasWebGL ? ' (no WebGL)' : ''}
                </span>
              </span>
              <select
                aria-label="3D Graphics Quality"
                value={graphicsPreference}
                onChange={(e) => onChangeGraphicsPreference(e.target.value as GraphicsQualityMode)}
                className={CONTROL_BASE}
              >
                <option value="auto">Auto (adaptive)</option>
                <option value="high">High</option>
                <option value="balanced">Balanced</option>
                <option value="low">Low</option>
                <option value="disabled">Disabled (static SVG)</option>
              </select>
            </label>
          </div>
        </section>

        {/* Local Offline Models */}
        <section className="grid gap-4 py-6 md:grid-cols-12 md:gap-8">
          <div className="md:col-span-4">
            <h2 className="text-[13px] font-semibold text-vf-text-primary">Offline Models</h2>
            <p className="mt-0.5 text-[12px] text-vf-text-secondary">
              Multilingual Faster Whisper INT8 (CPU).
            </p>
            {freeDiskMb !== null && (
              <p className="mt-2 font-mono text-[11px] text-vf-text-muted tabular-nums">
                Free disk: {(freeDiskMb / 1024).toFixed(1)} GB
              </p>
            )}
          </div>
          <div className="md:col-span-8">
            {!connected ? (
              <p className="text-[12.5px] text-vf-text-secondary">
                Connect to the local backend to manage offline speech models.
              </p>
            ) : (
              <ul className="divide-y divide-vf-border border-y border-vf-border">
                {models.map((m) => {
                  const dl = downloads[m.id];
                  const isDlActive =
                    dl && ['queued', 'downloading', 'verifying'].includes(dl.status);
                  const isLoaded = activeModelId === m.id;
                  const isBusy = busyModelId === m.id;

                  return (
                    <li key={m.id} className="space-y-2 py-3.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[13px] font-medium text-vf-text-primary">
                              {m.display_name}
                            </span>
                            {m.recommended && <Badge tone="accent">Recommended</Badge>}
                            {isLoaded && <Badge tone="success" dot>Loaded</Badge>}
                          </div>
                          <p className="mt-0.5 text-[12px] text-vf-text-secondary">
                            {m.description}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-vf-text-muted tabular-nums">
                            ~{m.approx_size_mb} MB · min {m.min_ram_gb} GB RAM
                            {m.installed ? ` · installed (${m.installed_size_mb} MB)` : ''}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {isDlActive ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              icon={<X className="h-3.5 w-3.5" />}
                              onClick={() => void handleCancelDownload(dl.id, m.id)}
                            >
                              Cancel
                            </Button>
                          ) : !m.installed ? (
                            <Button
                              variant="primary"
                              size="sm"
                              icon={<Download className="h-3.5 w-3.5" />}
                              onClick={() => void handleStartDownload(m.id)}
                            >
                              Download
                            </Button>
                          ) : (
                            <>
                              {isLoaded ? (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  loading={isBusy}
                                  icon={<Square className="h-3 w-3" />}
                                  onClick={() => void handleUnloadModel()}
                                >
                                  Unload
                                </Button>
                              ) : (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  loading={isBusy}
                                  icon={<Play className="h-3 w-3" />}
                                  onClick={() => void handleLoadModel(m.id)}
                                >
                                  Load
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={`Delete ${m.id} model`}
                                disabled={isBusy}
                                icon={<Trash2 className="h-3.5 w-3.5" />}
                                onClick={() => void handleDeleteModel(m.id)}
                              >
                                Delete
                              </Button>
                            </>
                          )}
                        </div>
                      </div>

                      {dl && isDlActive && (
                        <div className="flex items-center gap-2 text-[11.5px] text-vf-text-secondary">
                          <Loader2 className="h-3 w-3 animate-spin text-vf-accent-text" />
                          <span>{dl.message}</span>
                        </div>
                      )}
                      {dl && dl.status === 'failed' && (
                        <div className="text-[11.5px] text-vf-error">
                          {dl.error || dl.message}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* Dictation */}
        <section className="grid gap-4 py-6 md:grid-cols-12 md:gap-8">
          <div className="md:col-span-4">
            <h2 className="text-[13px] font-semibold text-vf-text-primary">Dictation</h2>
            <p className="mt-0.5 text-[12px] text-vf-text-secondary">
              Transcription mode and future global shortcut.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 md:col-span-8">
            <label className="block space-y-1.5">
              <span className="text-[12px] font-medium text-vf-text-secondary">
                Preferred Transcription Mode
              </span>
              <select
                aria-label="Preferred Transcription Mode"
                value={settings.transcription_mode}
                disabled={saving}
                onChange={(e) =>
                  void applyPatch(
                    { transcription_mode: e.target.value as TranscriptionMode },
                    'Transcription mode preference saved.',
                  )
                }
                className={CONTROL_BASE}
              >
                <option value="local">Local (Offline)</option>
                <option value="auto">Auto (Local + fallback)</option>
                <option value="cloud">Cloud</option>
              </select>
            </label>

            <div className="space-y-1.5">
              <span className="block text-[12px] font-medium text-vf-text-secondary">
                Global Hotkey (Phase 3)
              </span>
              <div className="flex gap-2">
                <input
                  type="text"
                  aria-label="Future Global Hotkey"
                  value={hotkey}
                  onChange={(e) => setHotkey(e.target.value)}
                  className={`${CONTROL_BASE} min-w-0 flex-1 font-mono text-[12.5px]`}
                />
                <Button
                  variant="primary"
                  loading={saving}
                  icon={<Save className="h-3.5 w-3.5" />}
                  onClick={() => {
                    const check = validateShortcutLocal(hotkey);
                    if (!check.valid) {
                      setStatusMessage(null);
                      setErrorMessage(check.reason ?? 'Invalid shortcut.');
                      return;
                    }
                    setHotkey(check.normalized);
                    void applyPatch({ shortcut_hotkey: check.normalized }, 'Hotkey preference saved.');
                  }}
                  className="h-9"
                >
                  Save
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* Privacy */}
        <section className="grid gap-4 py-6 md:grid-cols-12 md:gap-8">
          <div className="md:col-span-4">
            <h2 className="text-[13px] font-semibold text-vf-text-primary">Privacy</h2>
            <p className="mt-0.5 text-[12px] text-vf-text-secondary">
              Strict local-only safeguards.
            </p>
          </div>
          <div className="space-y-4 md:col-span-8">
            <ToggleSwitch
              checked={settings.privacy_mode}
              disabled={saving}
              label="Privacy Mode (Local-Only)"
              description="Blocks cloud transcription and cloud failover."
              onChange={(next) =>
                void applyPatch({ privacy_mode: next }, 'Privacy Mode preference saved.')
              }
            />
            <div className="border-t border-vf-border pt-4">
              <ToggleSwitch
                checked={settings.retain_history}
                disabled={saving}
                label="Auto-Save Transcript History"
                description="Off by default. Saves completed transcripts locally in SQLite."
                onChange={(next) =>
                  void applyPatch({ retain_history: next }, 'History retention preference saved.')
                }
              />
            </div>
            <div className="border-t border-vf-border pt-4">
              <ToggleSwitch
                checked={settings.audio_retention}
                disabled={saving}
                label="Retain Audio Recordings"
                description="Off by default. Temporary buffers purge after processing."
                onChange={(next) =>
                  void applyPatch({ audio_retention: next }, 'Audio retention preference saved.')
                }
              />
            </div>
          </div>
        </section>

        {/* Personalization & Advanced Tools (Progressive Disclosure) */}
        {onNavigate && (
          <section className="grid gap-4 py-6 md:grid-cols-12 md:gap-8">
            <div className="md:col-span-4">
              <h2 className="text-[13px] font-semibold text-vf-text-primary">
                Personalization &amp; Advanced
              </h2>
              <p className="mt-0.5 text-[12px] text-vf-text-secondary">
                Custom vocabulary, writing modes, and system diagnostics.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 md:col-span-8">
              <Button variant="secondary" size="sm" onClick={() => onNavigate('dictionary')}>
                Personal Dictionary
              </Button>
              <Button variant="secondary" size="sm" onClick={() => onNavigate('modes')}>
                Writing Modes
              </Button>
              <Button variant="secondary" size="sm" onClick={() => onNavigate('health')}>
                System Health &amp; Diagnostics
              </Button>
            </div>
          </section>
        )}

        {/* Session Token (hidden when genuine native Tauri auth handoff succeeds) */}
        {!nativeAuthActive && (
          <section className="grid gap-4 py-6 md:grid-cols-12 md:gap-8">
            <div className="md:col-span-4">
              <h2 className="text-[13px] font-semibold text-vf-text-primary">Session Token</h2>
              <p className="mt-0.5 text-[12px] text-vf-text-secondary">
                For browser development mode authentication.
              </p>
            </div>
            <div className="space-y-2 md:col-span-8">
              <div className="flex flex-wrap gap-2">
                <input
                  type="password"
                  aria-label="Session Token"
                  value={tokenInput}
                  placeholder="D:\VaaniFlowData\session.token"
                  onChange={(e) => setTokenInput(e.target.value)}
                  className={`${CONTROL_BASE} min-w-[200px] flex-1 font-mono text-[12.5px]`}
                />
                <Button
                  variant="secondary"
                  className="h-9"
                  onClick={() => onSaveSessionToken(tokenInput)}
                >
                  Apply Token
                </Button>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
