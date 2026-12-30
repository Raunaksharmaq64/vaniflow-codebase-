export type ThemeMode = 'dark' | 'light' | 'system';
export type PreferredLanguage = 'en' | 'hi' | 'hi-en';
export type TranscriptionMode = 'local' | 'cloud' | 'auto';
export type DictationMode = 'accuracy' | 'live';
export type InferenceProfileId = 'fast' | 'balanced' | 'accuracy';
export type RefinementModeId = 'raw' | 'clean' | 'smart' | 'professional' | 'developer';
export type NavPageId =
  | 'dashboard'
  | 'history'
  | 'settings'
  | 'about'
  | 'dictionary'
  | 'modes'
  | 'health';

export type RecordingState =
  | 'IDLE'
  | 'REQUESTING_PERMISSION'
  | 'INITIALIZING'
  | 'RECORDING'
  | 'STOPPING'
  | 'PREPROCESSING'
  | 'MODEL_LOADING'
  | 'QUEUED'
  | 'TRANSCRIBING'
  | 'COMPLETED'
  | 'CANCELLING'
  | 'CANCELLED'
  | 'ERROR';

export interface HealthResponse {
  status: 'ok';
  service: string;
  version: string;
  phase: string;
}

export interface DatabaseStatus {
  connected: boolean;
  engine: string;
  applied_migrations: string[];
  schema_version: string | null;
}

export interface SystemStatusResponse {
  service: string;
  backend_version: string;
  phase: string;
  operating_system: string;
  os_release: string;
  python_version: string;
  environment: string;
  host: string;
  port: number;
  database: DatabaseStatus;
  privacy_mode: boolean;
  providers_total: number;
  providers_ready: number;
  recording_available: boolean;
  transcription_available: boolean;
  text_injection_available: boolean;
}

export interface AppSettings {
  theme: ThemeMode;
  language: PreferredLanguage;
  transcription_mode: TranscriptionMode;
  shortcut_hotkey: string;
  privacy_mode: boolean;
  auto_insert_enabled: boolean;
  retain_history: boolean;
  audio_retention: boolean;
  updated_at: string | null;
}

export type AppSettingsPatch = Partial<Omit<AppSettings, 'updated_at'>>;

export interface ProviderStatusItem {
  id: string;
  display_name: string;
  category: 'stt' | 'refinement';
  is_local: boolean;
  supported_languages: string[];
  capabilities: string[];
  configured: boolean;
  status: 'ready' | 'unavailable' | 'not_implemented';
  reason: string;
  timeout_seconds: number;
  supports_cancellation: boolean;
}

export interface ProvidersStatusResponse {
  privacy_mode: boolean;
  external_calls_enabled: boolean;
  providers: ProviderStatusItem[];
}

export interface EngineState {
  engine: string;
  device: string;
  compute_type: string;
  cpu_threads: number;
  offline_only: boolean;
  model_loaded: boolean;
  loading: boolean;
  active_model_id: string | null;
  active_model_revision: string | null;
  load_duration_ms: number | null;
  idle_unload_seconds: number;
}

export interface AudioCapabilitiesResponse {
  supported_formats: string[];
  target_sample_rate: number;
  allowed_sample_rates: number[];
  max_audio_bytes: number;
  max_duration_seconds: number;
  offline_only: boolean;
  runtime_available: boolean;
  engine: EngineState;
  worker: {
    worker_alive: boolean;
    queue_size: number;
    max_queue_size: number;
    active_jobs: number;
    total_jobs_tracked: number;
  };
  free_disk_mb: number;
}

export interface ModelItem {
  id: string;
  display_name: string;
  repo_id: string;
  revision: string;
  approx_size_mb: number;
  min_ram_gb: number;
  multilingual: boolean;
  recommended: boolean;
  description: string;
  installed: boolean;
  active: boolean;
  installed_size_mb: number;
  local_path: string | null;
}

export interface ModelsListResponse {
  models_dir: string;
  free_disk_mb: number;
  active_model_id: string | null;
  engine: EngineState;
  models: ModelItem[];
}

export interface DownloadJobResponse {
  id: string;
  model_id: string;
  status: 'queued' | 'downloading' | 'verifying' | 'completed' | 'cancelled' | 'failed';
  message: string;
  created_at: string;
  completed_at: string | null;
  error: string | null;
}

export interface TranscriptionResultData {
  text: string;
  raw_text: string;
  normalized_text?: string;
  refined_text?: string;
  refinement_mode?: string;
  applied_rules?: string[];
  profile_id?: string;
  audio_enhanced?: boolean;
  raw_diagnostic?: boolean;
  repetition_detected?: boolean;
  repetition_retried?: boolean;
  audio_rms?: number;
  audio_peak?: number;
  original_sample_rate?: number;
  detected_language: string | null;
  language_probability: number | null;
  audio_duration_seconds: number;
  processing_duration_ms: number;
  real_time_factor: number;
  model_id: string;
  vad_used: boolean;
  segment_count: number;
  is_silent: boolean;
  is_clipping: boolean;
}

export interface TranscriptionJobResponse {
  id: string;
  session_id: string | null;
  model_id: string;
  requested_language: string;
  status: 'queued' | 'model_loading' | 'transcribing' | 'completed' | 'cancelled' | 'failed';
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  error: string | null;
  error_category: string | null;
  result: TranscriptionResultData | null;
  transcript_id: string | null;
}

export interface TranscriptRecord {
  id: string;
  session_id: string | null;
  original_text: string;
  edited_text: string | null;
  detected_language: string | null;
  requested_language: string | null;
  stt_provider: string | null;
  model_id: string | null;
  model_revision: string | null;
  audio_duration_ms: number | null;
  processing_duration_ms: number | null;
  word_count: number;
  status: string;
  error_category: string | null;
  privacy_mode: boolean;
  created_at: string;
  completed_at: string | null;
}

export interface TranscriptListResponse {
  items: TranscriptRecord[];
  total: number;
  limit: number;
  offset: number;
}

export interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

export interface InferenceProfileItem {
  id: InferenceProfileId;
  display_name: string;
  description: string;
  beam_size: number;
  best_of: number;
  temperature: number[];
  vad_min_silence_ms: number;
  vad_speech_pad_ms: number;
}

export interface RefinementModeItem {
  id: RefinementModeId;
  name: string;
  description: string;
}

export interface RefinementPreviewResponse {
  raw_text: string;
  normalized_text: string;
  refined_text: string;
  final_text: string;
  mode: RefinementModeId;
  applied_rules: string[];
  refinement_skipped: boolean;
  provider: string;
}

export interface DictionaryEntry {
  id: string;
  original_word: string;
  preferred_spelling: string;
  language: string;
  category: string;
  enabled: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CorrectionRule {
  id: string;
  wrong_phrase: string;
  preferred_text: string;
  language: string;
  case_sensitive: boolean;
  priority: number;
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface AppModeMapping {
  app_name: string;
  writing_mode: RefinementModeId;
  updated_at: string;
}

export interface LiveSessionResponse {
  id: string;
  model_id: string;
  language: string;
  profile_id: string;
  status: 'listening' | 'live_transcription' | 'finalizing' | 'completed' | 'cancelled' | 'failed';
  created_at: string;
  updated_at: string;
  last_seq: number;
  last_sample_offset: number;
  committed_text: string;
  pending_text: string;
  segments_processed: number;
  error: string | null;
}

export interface LiveSegmentResponse {
  session_id: string;
  seq: number;
  delta_text: string;
  committed_text: string;
  status: string;
  processing_duration_ms: number;
  real_time_factor: number;
}
