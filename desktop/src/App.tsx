import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { APP_CONFIG } from './app/config';
import { ErrorBoundary } from './components/ErrorBoundary';
import { VoiceEngineSetupModal } from './components/VoiceEngineSetupModal';
import { isVoiceSetupDismissed } from './components/voiceSetupStorage';
import { useGraphicsQuality } from './hooks/useGraphicsQuality';
import { useLiveVoiceRecorder } from './hooks/useLiveVoiceRecorder';
import { useVoiceRecorder } from './hooks/useVoiceRecorder';
import { AppLayout } from './layouts/AppLayout';
import { DashboardPage } from './pages/DashboardPage';
import { defaultApiClient, type VaaniFlowApiClient } from './services/apiClient';
import { selectModelForLanguage } from './services/modelRouting';
import { isTauriRuntime, readNativeSessionToken } from './services/nativeBridge';
import type {
  AppSettings,
  AppSettingsPatch,
  DictationMode,
  InferenceProfileId,
  ModelItem,
  NavPageId,
  PreferredLanguage,
  ProvidersStatusResponse,
  RefinementModeId,
  SystemStatusResponse,
  ThemeMode,
} from './types/api';

// Route-level code splitting for non-critical pages
const loadHistoryPage = () => import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage }));
const loadDictionaryPage = () =>
  import('./pages/DictionaryPage').then((m) => ({ default: m.DictionaryPage }));
const loadModesPage = () => import('./pages/ModesPage').then((m) => ({ default: m.ModesPage }));
const loadSettingsPage = () =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }));
const loadSystemHealthPage = () =>
  import('./pages/SystemHealthPage').then((m) => ({ default: m.SystemHealthPage }));
const loadAboutPage = () => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage }));

const HistoryPage = lazy(loadHistoryPage);
const DictionaryPage = lazy(loadDictionaryPage);
const ModesPage = lazy(loadModesPage);
const SettingsPage = lazy(loadSettingsPage);
const SystemHealthPage = lazy(loadSystemHealthPage);
const AboutPage = lazy(loadAboutPage);

const ROUTE_PREFETCHERS: Partial<Record<NavPageId, () => Promise<unknown>>> = {
  history: loadHistoryPage,
  dictionary: loadDictionaryPage,
  modes: loadModesPage,
  settings: loadSettingsPage,
  health: loadSystemHealthPage,
  about: loadAboutPage,
};

const DEFAULT_LOCAL_SETTINGS: AppSettings = {
  theme: 'dark',
  language: 'hi-en',
  transcription_mode: 'local',
  shortcut_hotkey: 'Ctrl+Shift+Space',
  privacy_mode: true,
  auto_insert_enabled: false,
  retain_history: false,
  audio_retention: false,
  updated_at: null,
};

function resolveUseDark(theme: ThemeMode): boolean {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  return theme === 'dark' || (theme === 'system' && prefersDark);
}

function PageFallback() {
  return (
    <div className="py-12 text-[12.5px] text-vf-text-muted" role="status" aria-live="polite">
      Loading view…
    </div>
  );
}

interface AppProps {
  apiClient?: VaaniFlowApiClient;
}

export function App({ apiClient = defaultApiClient }: AppProps) {
  const [activePage, setActivePage] = useState<NavPageId>('dashboard');
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_LOCAL_SETTINGS);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionToken, setSessionToken] = useState<string>(
    apiClient.getSessionToken() || APP_CONFIG.sessionToken,
  );
  const [systemStatus, setSystemStatus] = useState<SystemStatusResponse | null>(null);
  const [providersStatus, setProvidersStatus] = useState<ProvidersStatusResponse | null>(null);
  const [models, setModels] = useState<ModelItem[]>([]);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [activeModelId, setActiveModelId] = useState<string | null>(null);
  const [selectedModelId, setSelectedModelId] = useState<string>(() => {
    try {
      return window.localStorage.getItem('vf_selected_model') || 'small';
    } catch {
      return 'small';
    }
  });
  const [inferenceProfile] = useState<InferenceProfileId>('balanced');
  const [dictationMode] = useState<DictationMode>('accuracy');
  const [refinementMode, setRefinementMode] = useState<RefinementModeId>('clean');
  const [rawDiagnostic] = useState<boolean>(false);
  const [vadEnabled] = useState<boolean>(true);
  const [freeDiskMb, setFreeDiskMb] = useState<number | null>(null);
  const [nativeAuthActive, setNativeAuthActive] = useState(false);

  const graphics = useGraphicsQuality();
  const isDark = resolveUseDark(settings.theme);

  const nativeSessionRef = useRef<number | null>(null);
  const lastInsertedSessionRef = useRef<number | null>(null);

  const recorder = useVoiceRecorder({
    apiClient,
    language: settings.language,
    modelId: selectedModelId,
    profileId: inferenceProfile,
    refinementMode,
    rawDiagnostic,
    vadEnabled,
    saveToHistory: settings.retain_history,
    onTranscriptCompleted: (_transcriptId, text) => {
      if (!isTauriRuntime() || nativeSessionRef.current === null) return;
      const sessionId = nativeSessionRef.current;
      if (lastInsertedSessionRef.current === sessionId) return;
      lastInsertedSessionRef.current = sessionId;
      nativeSessionRef.current = null;
      void (async () => {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          const { emit } = await import('@tauri-apps/api/event');
          if (text.trim()) {
            await emit('vaaniflow://widget-state', { state: 'inserting', message: 'Inserting…' });
            const outcome = await invoke<{ inserted: boolean; message: string }>(
              'insert_transcript_text',
              {
                sessionId,
                text,
                strategy: 'clipboard',
                preserveClipboard: true,
              },
            );
            if (!outcome.inserted) {
              await emit('vaaniflow://widget-state', { state: 'error', message: outcome.message });
              await invoke('finish_session', { sessionId });
              return;
            }
            await emit('vaaniflow://widget-state', { state: 'done', message: 'Inserted' });
          } else {
            await emit('vaaniflow://widget-state', { state: 'error', message: 'No speech detected' });
          }
          await invoke('finish_session', { sessionId });
          window.setTimeout(() => {
            void invoke('hide_widget').catch(() => {});
          }, 550);
        } catch {
          // Preserve transcript in dashboard if insertion fails
        }
      })();
    },
  });

  const liveRecorder = useLiveVoiceRecorder({
    apiClient,
    language: settings.language,
    modelId: selectedModelId,
    profileId: inferenceProfile,
    vadEnabled,
    onCommitDelta: undefined,
    onSessionCompleted: undefined,
  });

  // Live Mode is deferred behind APP_CONFIG.liveTypingEnabled (always Accuracy Mode in Phase 7.5).
  const activeDictationMode: DictationMode = APP_CONFIG.liveTypingEnabled
    ? dictationMode
    : 'accuracy';

  // Stable refs prevent stale closures & constant Tauri listener teardown
  const startRef = useRef<() => Promise<unknown>>(recorder.startRecording);
  const stopRef = useRef<() => Promise<unknown>>(recorder.stopAndTranscribe);
  const cancelRef = useRef<() => void>(recorder.cancel);
  useEffect(() => {
    startRef.current = recorder.startRecording;
    stopRef.current = recorder.stopAndTranscribe;
    cancelRef.current = recorder.cancel;
  }, [recorder.cancel, recorder.startRecording, recorder.stopAndTranscribe]);

  // Forward real recorder state (Accuracy OR Live) to floating widget window
  useEffect(() => {
    if (!isTauriRuntime() || nativeSessionRef.current === null) return;
    void (async () => {
      const { emit } = await import('@tauri-apps/api/event');
      if (dictationMode === 'live') {
        if (liveRecorder.status === 'RECORDING') {
          await emit('vaaniflow://widget-state', { state: 'recording', message: 'Live listening' });
        } else if (liveRecorder.status === 'FINALIZING') {
          await emit('vaaniflow://widget-state', { state: 'processing', message: 'Finalizing…' });
        } else if (liveRecorder.status === 'ERROR') {
          await emit('vaaniflow://widget-state', {
            state: 'error',
            message: liveRecorder.error || 'Live typing error',
          });
        }
        return;
      }
      if (recorder.state === 'RECORDING') {
        await emit('vaaniflow://widget-state', { state: 'recording', message: 'Listening' });
      } else if (
        recorder.state === 'STOPPING' ||
        recorder.state === 'PREPROCESSING' ||
        recorder.state === 'MODEL_LOADING' ||
        recorder.state === 'QUEUED' ||
        recorder.state === 'TRANSCRIBING'
      ) {
        await emit('vaaniflow://widget-state', { state: 'processing', message: 'Transcribing…' });
      } else if (recorder.state === 'ERROR') {
        await emit('vaaniflow://widget-state', {
          state: 'error',
          message: recorder.error || 'Error',
        });
      }
    })();
  }, [dictationMode, liveRecorder.error, liveRecorder.status, recorder.error, recorder.state]);

  // Register native Tauri global shortcut & widget listeners ONCE on mount
  useEffect(() => {
    if (!isTauriRuntime()) return;
    let cleanup: (() => void) | undefined;
    void (async () => {
      const { listen } = await import('@tauri-apps/api/event');
      const { invoke } = await import('@tauri-apps/api/core');
      const uStart = await listen<number>('vaaniflow://shortcut-start', (event) => {
        nativeSessionRef.current = event.payload;
        void startRef.current();
      });
      const uStop = await listen<number>('vaaniflow://shortcut-stop', () => {
        void stopRef.current();
      });
      const uWidgetStop = await listen('vaaniflow://widget-stop', () => {
        void stopRef.current();
      });
      const uWidgetCancel = await listen('vaaniflow://widget-cancel', () => {
        nativeSessionRef.current = null;
        cancelRef.current();
        void invoke('cancel_session').catch(() => {});
      });
      cleanup = () => {
        uStart();
        uStop();
        uWidgetStop();
        uWidgetCancel();
      };
    })();
    return () => {
      cleanup?.();
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Forward throttled (~25 Hz) scalar RMS amplitude directly to the native floating widget.
  // Never sends raw PCM audio and stops immediately when recording ends.
  const isAnyRecording =
    recorder.state === 'RECORDING' || liveRecorder.status === 'RECORDING';
  useEffect(() => {
    if (!isTauriRuntime() || !isAnyRecording) return;
    let active = true;
    let timerId: number | null = null;
    void (async () => {
      const { emitTo } = await import('@tauri-apps/api/event');
      if (!active) return;
      timerId = window.setInterval(() => {
        const rms =
          dictationMode === 'live'
            ? liveRecorder.audioLevelRef.current.rms
            : recorder.audioLevelRef.current.rms;
        void emitTo('widget', 'vaaniflow://widget-amplitude', { rms }).catch(() => {});
      }, 40);
    })();
    return () => {
      active = false;
      if (timerId !== null) window.clearInterval(timerId);
    };
  }, [dictationMode, isAnyRecording, liveRecorder.audioLevelRef, recorder.audioLevelRef]);

  const refreshModels = useCallback(async () => {
    try {
      const resp = await apiClient.getModels();
      setModels(resp.models);
      setActiveModelId(resp.active_model_id);
      setFreeDiskMb(resp.free_disk_mb);
      setModelsLoaded(true);
      // Ensure selected model actually exists locally (prefer small -> base -> first installed)
      const installed = resp.models.filter((m) => m.installed);
      if (installed.length > 0) {
        setSelectedModelId((prev) => {
          if (installed.some((m) => m.id === prev)) return prev;
          const preferred =
            installed.find((m) => m.id === 'small') ||
            installed.find((m) => m.id === 'base') ||
            installed[0];
          return preferred ? preferred.id : prev;
        });
      }
    } catch {
      // Ignore if endpoint unavailable (e.g., older mock client)
    }
  }, [apiClient]);

  // Show first-launch setup modal (Option 1 + Option 3) when connected with no local model
  // and user has neither dismissed setup nor opted into cloud mode.
  useEffect(() => {
    if (!connected || !modelsLoaded) return;
    const hasInstalled = models.some((m) => m.installed);
    const alreadyCloud = !settings.privacy_mode && settings.transcription_mode === 'cloud';
    if (!hasInstalled && !alreadyCloud && !isVoiceSetupDismissed()) {
      setShowSetupModal(true);
    }
  }, [connected, models, modelsLoaded, settings.privacy_mode, settings.transcription_mode]);

  const refreshBackendState = useCallback(
    async (options?: { retryOnStartup?: boolean }) => {
      const isNative = isTauriRuntime();
      const maxAttempts = isNative && options?.retryOnStartup ? 12 : 1;
      setLoading(true);
      setError(null);

      try {
        for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
          try {
            // In genuine native Tauri mode, automatically pull the authoritative local session token
            // before making authenticated API calls.
            if (isNative) {
              const nativeToken = await readNativeSessionToken();
              if (nativeToken) {
                apiClient.setSessionToken(nativeToken);
                setSessionToken(nativeToken);
                setNativeAuthActive(true);
              }
            }

            await apiClient.getHealth();
            setConnected(true);

            let sys: SystemStatusResponse;
            let cfg: AppSettings;
            let prov: ProvidersStatusResponse;
            try {
              [sys, cfg, prov] = await Promise.all([
                apiClient.getSystemStatus(),
                apiClient.getSettings(),
                apiClient.getProvidersStatus(),
              ]);
            } catch (authErr) {
              const authMsg = authErr instanceof Error ? authErr.message : '';
              // Handle backend restart / token rotation once in native mode before failing.
              if (isNative && authMsg.toLowerCase().includes('session token')) {
                const freshToken = await readNativeSessionToken();
                if (freshToken && freshToken !== apiClient.getSessionToken()) {
                  apiClient.setSessionToken(freshToken);
                  setSessionToken(freshToken);
                  setNativeAuthActive(true);
                  [sys, cfg, prov] = await Promise.all([
                    apiClient.getSystemStatus(),
                    apiClient.getSettings(),
                    apiClient.getProvidersStatus(),
                  ]);
                } else {
                  throw authErr;
                }
              } else {
                throw authErr;
              }
            }

            setSystemStatus(sys);
            setSettings(cfg);
            setProvidersStatus(prov);
            setError(null);
            void refreshModels();
            return;
          } catch (err) {
            const isLast = attempt === maxAttempts - 1;
            if (!isLast) {
              await new Promise<void>((resolve) => {
                window.setTimeout(resolve, Math.min(400 + attempt * 100, 800));
              });
              continue;
            }
            const msg = err instanceof Error ? err.message : 'Unable to reach backend.';
            if (msg.toLowerCase().includes('session token')) {
              setConnected(true);
              setError(
                isNative
                  ? 'Local backend authentication is still synchronizing. Click Refresh to retry.'
                  : 'Backend is running, but a valid session token is required (configure in Settings).',
              );
            } else {
              setConnected(false);
              setSystemStatus(null);
              setProvidersStatus(null);
              setModels([]);
              setActiveModelId(null);
              setError(msg);
            }
          }
        }
      } finally {
        setLoading(false);
      }
    },
    [apiClient, refreshModels],
  );

  useEffect(() => {
    void refreshBackendState({ retryOnStartup: true });
  }, [refreshBackendState]);

  const handleUpdateSettings = useCallback(
    async (patch: AppSettingsPatch) => {
      if (!connected) {
        setSettings((prev) => ({ ...prev, ...patch }));
        throw new Error('Backend disconnected — change applied locally only and was not persisted.');
      }
      const updated = await apiClient.updateSettings(patch);
      setSettings(updated);
    },
    [apiClient, connected],
  );

  // Deterministically route language -> best installed local model whenever language or model list changes.
  useEffect(() => {
    if (!modelsLoaded || models.length === 0) return;
    const routed = selectModelForLanguage(settings.language, models, selectedModelId);
    if (routed !== selectedModelId) {
      setSelectedModelId(routed);
    }
  }, [models, modelsLoaded, selectedModelId, settings.language]);

  const handleChangeLanguage = useCallback(
    (lang: PreferredLanguage) => {
      setSettings((prev) => ({ ...prev, language: lang }));
      if (models.length > 0) {
        const routed = selectModelForLanguage(lang, models, selectedModelId);
        setSelectedModelId(routed);
      }
      if (connected) {
        void apiClient
          .updateSettings({ language: lang })
          .then(setSettings)
          .catch(() => {});
      }
    },
    [apiClient, connected, models, selectedModelId],
  );

  const handleSaveTranscript = useCallback(async () => {
    const text = recorder.transcript.trim();
    if (!text) return;
    if (recorder.lastTranscriptId) {
      await apiClient.updateTranscript(recorder.lastTranscriptId, text);
    } else {
      await apiClient.createTranscript({
        original_text: recorder.lastResult?.raw_text || text,
        edited_text: text,
        detected_language: recorder.lastResult?.detected_language ?? settings.language,
        requested_language: settings.language,
        model_id: recorder.lastResult?.model_id ?? selectedModelId,
        audio_duration_ms: recorder.lastResult
          ? Math.round(recorder.lastResult.audio_duration_seconds * 1000)
          : null,
        processing_duration_ms: recorder.lastResult?.processing_duration_ms ?? null,
      });
    }
  }, [apiClient, recorder.lastResult, recorder.lastTranscriptId, recorder.transcript, selectedModelId, settings.language]);

  const handleToggleTheme = useCallback(() => {
    const next: ThemeMode = settings.theme === 'dark' ? 'light' : 'dark';
    setSettings((prev) => ({ ...prev, theme: next }));
    if (connected) {
      void apiClient
        .updateSettings({ theme: next })
        .then(setSettings)
        .catch(() => {
          // Keep local theme switch responsive even if offline
        });
    }
  }, [apiClient, connected, settings.theme]);

  const handleSaveSessionToken = useCallback(
    (token: string) => {
      setSessionToken(token);
      apiClient.setSessionToken(token);
      void refreshBackendState();
    },
    [apiClient, refreshBackendState],
  );

  // Intent-based prefetching (respects save-data preferences)
  const handlePrefetchPage = useCallback((page: NavPageId) => {
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (nav.connection?.saveData) return;
    const prefetcher = ROUTE_PREFETCHERS[page];
    if (prefetcher) void prefetcher();
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <AppLayout
          activePage={activePage}
          onSelectPage={setActivePage}
          onPrefetchPage={handlePrefetchPage}
          backendConnected={connected}
          privacyMode={settings.privacy_mode}
          theme={settings.theme}
          onToggleTheme={handleToggleTheme}
        >
          <Suspense fallback={<PageFallback />}>
            {activePage === 'dashboard' && (
              <DashboardPage
                connected={connected}
                isDark={isDark}
                settings={settings}
                graphicsQuality={graphics.resolved}
                recorder={recorder}
                models={models}
                selectedModelId={selectedModelId}
                dictationMode={activeDictationMode}
                onChangeLanguage={handleChangeLanguage}
                onSaveTranscript={handleSaveTranscript}
                onNavigate={setActivePage}
              />
            )}
            {activePage === 'history' && (
              <HistoryPage apiClient={apiClient} connected={connected} />
            )}
            {activePage === 'dictionary' && (
              <DictionaryPage apiClient={apiClient} connected={connected} />
            )}
            {activePage === 'modes' && (
              <ModesPage
                apiClient={apiClient}
                connected={connected}
                language={settings.language}
                activeMode={refinementMode}
                onSelectMode={setRefinementMode}
              />
            )}
            {activePage === 'settings' && (
              <SettingsPage
                apiClient={apiClient}
                settings={settings}
                connected={connected}
                sessionToken={sessionToken}
                models={models}
                activeModelId={activeModelId}
                freeDiskMb={freeDiskMb}
                onRefreshModels={refreshModels}
                graphicsPreference={graphics.preference}
                graphicsResolved={graphics.resolved}
                hasWebGL={graphics.hasWebGL}
                nativeAuthActive={nativeAuthActive}
                onChangeGraphicsPreference={graphics.updatePreference}
                onSaveSessionToken={handleSaveSessionToken}
                onUpdateSettings={handleUpdateSettings}
                onNavigate={setActivePage}
              />
            )}
            {activePage === 'health' && (
              <SystemHealthPage
                connected={connected}
                loading={loading}
                error={error}
                systemStatus={systemStatus}
                providersStatus={providersStatus}
                graphicsResolved={graphics.resolved}
                hasWebGL={graphics.hasWebGL}
                onRefresh={() => void refreshBackendState()}
              />
            )}
            {activePage === 'about' && <AboutPage />}
          </Suspense>
        </AppLayout>
        {showSetupModal && (
          <VoiceEngineSetupModal
            apiClient={apiClient}
            models={models}
            onRefreshModels={refreshModels}
            onSelectModelId={setSelectedModelId}
            onUpdateSettings={handleUpdateSettings}
            onClose={() => setShowSetupModal(false)}
          />
        )}
      </ErrorBoundary>
    </MotionConfig>
  );
}

export default App;
