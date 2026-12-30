import { APP_CONFIG } from '../app/config';
import type {
  ApiErrorPayload,
  AppModeMapping,
  AppSettings,
  AppSettingsPatch,
  AudioCapabilitiesResponse,
  CorrectionRule,
  DictionaryEntry,
  DownloadJobResponse,
  EngineState,
  HealthResponse,
  InferenceProfileId,
  InferenceProfileItem,
  LiveSegmentResponse,
  LiveSessionResponse,
  ModelsListResponse,
  ProvidersStatusResponse,
  RefinementModeId,
  RefinementModeItem,
  RefinementPreviewResponse,
  SystemStatusResponse,
  TranscriptListResponse,
  TranscriptRecord,
  TranscriptionJobResponse,
} from '../types/api';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(message: string, status: number, code = 'api_error') {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

export interface VaaniFlowClientOptions {
  baseUrl?: string;
  sessionToken?: string;
  fetchImpl?: typeof fetch;
}

export class VaaniFlowApiClient {
  private readonly baseUrl: string;
  private sessionToken: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: VaaniFlowClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? APP_CONFIG.defaultBackendUrl).replace(/\/+$/, '');
    this.sessionToken = options.sessionToken ?? APP_CONFIG.sessionToken;
    this.fetchImpl = options.fetchImpl ?? fetch.bind(globalThis);
  }

  public setSessionToken(token: string): void {
    this.sessionToken = token.trim();
  }

  public getSessionToken(): string {
    return this.sessionToken;
  }

  private async request<T>(
    path: string,
    init: RequestInit = {},
    requireAuth = true,
    timeoutMs: number = APP_CONFIG.requestTimeoutMs,
  ): Promise<T> {
    const controller = new AbortController();
    const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);

    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (requireAuth && this.sessionToken) {
      headers.set('X-VaaniFlow-Token', this.sessionToken);
    }

    try {
      const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        ...init,
        headers,
        signal: controller.signal,
      });

      if (!response.ok) {
        let message = `Request failed with status ${response.status}.`;
        let code = 'http_error';
        try {
          const data = (await response.json()) as ApiErrorPayload;
          if (data.error?.message) message = data.error.message;
          if (data.error?.code) code = data.error.code;
        } catch {
          // Keep generic message when body is not JSON
        }
        throw new ApiClientError(message, response.status, code);
      }

      return (await response.json()) as T;
    } catch (error) {
      if (error instanceof ApiClientError) throw error;
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new ApiClientError('Backend request timed out.', 0, 'timeout');
      }
      throw new ApiClientError(
        'Cannot reach the local VaaniFlow backend.',
        0,
        'network_error',
      );
    } finally {
      globalThis.clearTimeout(timer);
    }
  }

  public getHealth(): Promise<HealthResponse> {
    return this.request<HealthResponse>('/health', { method: 'GET' }, false);
  }

  public getSystemStatus(): Promise<SystemStatusResponse> {
    return this.request<SystemStatusResponse>('/api/v1/system/status', { method: 'GET' });
  }

  public getSettings(): Promise<AppSettings> {
    return this.request<AppSettings>('/api/v1/settings', { method: 'GET' });
  }

  public updateSettings(patch: AppSettingsPatch): Promise<AppSettings> {
    return this.request<AppSettings>('/api/v1/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  }

  public getProvidersStatus(): Promise<ProvidersStatusResponse> {
    return this.request<ProvidersStatusResponse>('/api/v1/providers/status', {
      method: 'GET',
    });
  }

  public getAudioCapabilities(): Promise<AudioCapabilitiesResponse> {
    return this.request<AudioCapabilitiesResponse>('/api/v1/audio/capabilities', {
      method: 'GET',
    });
  }

  public getModels(): Promise<ModelsListResponse> {
    return this.request<ModelsListResponse>('/api/v1/stt/models', { method: 'GET' });
  }

  public startModelDownload(modelId: string): Promise<DownloadJobResponse> {
    return this.request<DownloadJobResponse>('/api/v1/stt/models/download', {
      method: 'POST',
      body: JSON.stringify({ model_id: modelId }),
    });
  }

  public getDownloadStatus(downloadId: string): Promise<DownloadJobResponse> {
    return this.request<DownloadJobResponse>(
      `/api/v1/stt/models/downloads/${encodeURIComponent(downloadId)}`,
      { method: 'GET' },
    );
  }

  public cancelModelDownload(downloadId: string): Promise<DownloadJobResponse> {
    return this.request<DownloadJobResponse>(
      `/api/v1/stt/models/downloads/${encodeURIComponent(downloadId)}/cancel`,
      { method: 'POST' },
    );
  }

  public loadModel(modelId: string): Promise<EngineState> {
    return this.request<EngineState>(
      '/api/v1/stt/models/load',
      {
        method: 'POST',
        body: JSON.stringify({ model_id: modelId }),
      },
      true,
      60_000,
    );
  }

  public unloadModel(): Promise<EngineState> {
    return this.request<EngineState>('/api/v1/stt/models/unload', { method: 'POST' });
  }

  public deleteModel(modelId: string): Promise<{ deleted: boolean; model_id: string }> {
    return this.request<{ deleted: boolean; model_id: string }>(
      `/api/v1/stt/models/${encodeURIComponent(modelId)}`,
      { method: 'DELETE' },
    );
  }

  public transcribeWav(
    wavBlob: Blob,
    options: {
      modelId: string;
      language: string;
      vadFilter?: boolean;
      saveToHistory?: boolean;
      sessionId?: string;
      profileId?: InferenceProfileId;
      refinementMode?: RefinementModeId;
      enhanceAudio?: boolean;
      rawDiagnostic?: boolean;
    },
  ): Promise<TranscriptionJobResponse> {
    const params = new URLSearchParams({
      model_id: options.modelId,
      language: options.language,
      vad_filter: String(options.vadFilter ?? true),
      save_to_history: String(options.saveToHistory ?? false),
      profile: options.profileId ?? 'balanced',
      refinement_mode: options.refinementMode ?? 'clean',
      enhance_audio: String(options.enhanceAudio ?? true),
      raw_diagnostic: String(options.rawDiagnostic ?? false),
    });
    if (options.sessionId) params.set('session_id', options.sessionId);

    return this.request<TranscriptionJobResponse>(
      `/api/v1/stt/transcribe?${params.toString()}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'audio/wav' },
        body: wavBlob,
      },
      true,
      30_000,
    );
  }

  public getTranscriptionJob(jobId: string): Promise<TranscriptionJobResponse> {
    return this.request<TranscriptionJobResponse>(
      `/api/v1/stt/jobs/${encodeURIComponent(jobId)}`,
      { method: 'GET' },
    );
  }

  public cancelTranscriptionJob(jobId: string): Promise<TranscriptionJobResponse> {
    return this.request<TranscriptionJobResponse>(
      `/api/v1/stt/jobs/${encodeURIComponent(jobId)}/cancel`,
      { method: 'POST' },
    );
  }

  public listTranscripts(params?: {
    search?: string;
    language?: string;
    modelId?: string;
    limit?: number;
    offset?: number;
  }): Promise<TranscriptListResponse> {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.language) qs.set('language', params.language);
    if (params?.modelId) qs.set('model_id', params.modelId);
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.offset) qs.set('offset', String(params.offset));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this.request<TranscriptListResponse>(`/api/v1/transcripts${suffix}`, {
      method: 'GET',
    });
  }

  public createTranscript(payload: {
    original_text: string;
    edited_text?: string | null;
    detected_language?: string | null;
    requested_language?: string | null;
    model_id?: string | null;
    audio_duration_ms?: number | null;
    processing_duration_ms?: number | null;
  }): Promise<TranscriptRecord> {
    return this.request<TranscriptRecord>('/api/v1/transcripts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  public updateTranscript(id: string, editedText: string): Promise<TranscriptRecord> {
    return this.request<TranscriptRecord>(`/api/v1/transcripts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ edited_text: editedText }),
    });
  }

  public deleteTranscript(id: string): Promise<{ deleted: boolean; id: string }> {
    return this.request<{ deleted: boolean; id: string }>(
      `/api/v1/transcripts/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
  }

  public clearTranscripts(): Promise<{ cleared: boolean; removed_count: number }> {
    return this.request<{ cleared: boolean; removed_count: number }>('/api/v1/transcripts', {
      method: 'DELETE',
    });
  }

  public getInferenceProfiles(): Promise<{
    default_profile_id: InferenceProfileId;
    profiles: InferenceProfileItem[];
  }> {
    return this.request('/api/v1/stt/profiles', { method: 'GET' });
  }

  public getRefinementModes(): Promise<{ modes: RefinementModeItem[] }> {
    return this.request('/api/v1/refinement/modes', { method: 'GET' });
  }

  public previewRefinement(payload: {
    text: string;
    mode: RefinementModeId;
    language: string;
  }): Promise<RefinementPreviewResponse> {
    return this.request<RefinementPreviewResponse>('/api/v1/refinement/preview', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  public listDictionary(params?: {
    search?: string;
    language?: string;
    category?: string;
  }): Promise<{ items: DictionaryEntry[]; total: number }> {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.language) qs.set('language', params.language);
    if (params?.category) qs.set('category', params.category);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this.request(`/api/v1/dictionary${suffix}`, { method: 'GET' });
  }

  public createDictionaryEntry(payload: {
    original_word: string;
    preferred_spelling: string;
    language?: string;
    category?: string;
    enabled?: boolean;
    notes?: string | null;
  }): Promise<DictionaryEntry> {
    return this.request<DictionaryEntry>('/api/v1/dictionary', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  public updateDictionaryEntry(
    id: string,
    payload: Partial<
      Pick<
        DictionaryEntry,
        'original_word' | 'preferred_spelling' | 'language' | 'category' | 'enabled' | 'notes'
      >
    >,
  ): Promise<DictionaryEntry> {
    return this.request<DictionaryEntry>(`/api/v1/dictionary/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  public deleteDictionaryEntry(id: string): Promise<{ deleted: boolean; id: string }> {
    return this.request(`/api/v1/dictionary/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  public exportDictionary(): Promise<{
    version: number;
    entries: Array<
      Pick<
        DictionaryEntry,
        'original_word' | 'preferred_spelling' | 'language' | 'category' | 'enabled' | 'notes'
      >
    >;
    count: number;
  }> {
    return this.request('/api/v1/dictionary/export', { method: 'GET' });
  }

  public importDictionary(
    entries: Array<Partial<DictionaryEntry>>,
  ): Promise<{ added: number; skipped: number }> {
    return this.request('/api/v1/dictionary/import', {
      method: 'POST',
      body: JSON.stringify({ entries }),
    });
  }

  public listCorrections(language?: string): Promise<{ items: CorrectionRule[]; total: number }> {
    const suffix = language ? `?language=${encodeURIComponent(language)}` : '';
    return this.request(`/api/v1/corrections${suffix}`, { method: 'GET' });
  }

  public createCorrection(payload: {
    wrong_phrase: string;
    preferred_text: string;
    language?: string;
    case_sensitive?: boolean;
    priority?: number;
    enabled?: boolean;
  }): Promise<CorrectionRule> {
    return this.request<CorrectionRule>('/api/v1/corrections', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  public updateCorrection(
    id: string,
    payload: Partial<
      Pick<
        CorrectionRule,
        'wrong_phrase' | 'preferred_text' | 'language' | 'case_sensitive' | 'priority' | 'enabled'
      >
    >,
  ): Promise<CorrectionRule> {
    return this.request<CorrectionRule>(`/api/v1/corrections/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  public deleteCorrection(id: string): Promise<{ deleted: boolean; id: string }> {
    return this.request(`/api/v1/corrections/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  public listAppModes(): Promise<{ items: AppModeMapping[]; total: number }> {
    return this.request('/api/v1/app-modes', { method: 'GET' });
  }

  public setAppMode(appName: string, writingMode: RefinementModeId): Promise<AppModeMapping> {
    return this.request<AppModeMapping>(`/api/v1/app-modes/${encodeURIComponent(appName)}`, {
      method: 'PUT',
      body: JSON.stringify({ writing_mode: writingMode }),
    });
  }

  public deleteAppMode(appName: string): Promise<{ deleted: boolean; app_name: string }> {
    return this.request(`/api/v1/app-modes/${encodeURIComponent(appName)}`, { method: 'DELETE' });
  }

  public createLiveSession(payload: {
    model_id: string;
    language: string;
    profile_id: string;
  }): Promise<LiveSessionResponse> {
    return this.request<LiveSessionResponse>('/api/v1/live/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  public getLiveSession(sessionId: string): Promise<LiveSessionResponse> {
    return this.request<LiveSessionResponse>(
      `/api/v1/live/sessions/${encodeURIComponent(sessionId)}`,
      { method: 'GET' },
    );
  }

  public submitLiveSegment(
    sessionId: string,
    wavBlob: Blob,
    params: { seq: number; sampleOffset: number; isFinal?: boolean; vadFilter?: boolean },
  ): Promise<LiveSegmentResponse> {
    const qs = new URLSearchParams({
      seq: String(params.seq),
      sample_offset: String(params.sampleOffset),
      is_final: String(params.isFinal ?? false),
      vad_filter: String(params.vadFilter ?? true),
    });
    return this.request<LiveSegmentResponse>(
      `/api/v1/live/sessions/${encodeURIComponent(sessionId)}/segments?${qs.toString()}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'audio/wav' },
        body: wavBlob,
      },
      true,
      45_000,
    );
  }

  public finalizeLiveSession(sessionId: string): Promise<LiveSessionResponse> {
    return this.request<LiveSessionResponse>(
      `/api/v1/live/sessions/${encodeURIComponent(sessionId)}/finalize`,
      { method: 'POST' },
    );
  }

  public cancelLiveSession(sessionId: string): Promise<LiveSessionResponse> {
    return this.request<LiveSessionResponse>(
      `/api/v1/live/sessions/${encodeURIComponent(sessionId)}/cancel`,
      { method: 'POST' },
    );
  }
}

export const defaultApiClient = new VaaniFlowApiClient();
