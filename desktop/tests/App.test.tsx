import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { ErrorBoundary } from '../src/components/ErrorBoundary';
import {
  resolveGraphicsQuality,
  stepDownQuality,
} from '../src/graphics/quality/graphicsQuality';
import { VaaniFlowApiClient } from '../src/services/apiClient';
import { validateShortcutLocal } from '../src/services/nativeBridge';
import type {
  AppSettings,
  ProvidersStatusResponse,
  SystemStatusResponse,
} from '../src/types/api';

interface MockOptions {
  connected?: boolean;
  unauthorized?: boolean;
  failPatch?: boolean;
}

function buildMockClient(options: MockOptions = {}) {
  let connected = options.connected ?? true;
  let unauthorized = options.unauthorized ?? false;
  let failPatch = options.failPatch ?? false;

  let storedSettings: AppSettings = {
    theme: 'dark',
    language: 'hi-en',
    transcription_mode: 'local',
    shortcut_hotkey: 'Ctrl+Shift+Space',
    privacy_mode: true,
    auto_insert_enabled: false,
    retain_history: false,
    audio_retention: false,
    updated_at: '2026-12-30T00:00:00Z',
  };

  const sysStatus: SystemStatusResponse = {
    service: 'vaaniflow-backend',
    backend_version: '0.1.0',
    phase: 'phase-1',
    operating_system: 'Windows',
    os_release: '11',
    python_version: '3.13.15',
    environment: 'test',
    host: '127.0.0.1',
    port: 8765,
    database: {
      connected: true,
      engine: 'sqlite',
      applied_migrations: ['0001_initial_schema'],
      schema_version: '0001_initial_schema',
    },
    privacy_mode: true,
    providers_total: 5,
    providers_ready: 0,
    recording_available: false,
    transcription_available: false,
    text_injection_available: false,
  };

  const provStatus: ProvidersStatusResponse = {
    privacy_mode: true,
    external_calls_enabled: false,
    providers: [
      {
        id: 'faster_whisper',
        display_name: 'Faster Whisper (CPU INT8)',
        category: 'stt',
        is_local: true,
        supported_languages: ['en', 'hi', 'hi-en'],
        capabilities: ['offline'],
        configured: false,
        status: 'not_implemented',
        reason: 'Planned for Phase 2.',
        timeout_seconds: 60,
        supports_cancellation: true,
      },
    ],
  };

  const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (!connected) {
      throw new TypeError('Failed to fetch');
    }
    const url = String(input);
    if (url.endsWith('/health')) {
      return new Response(
        JSON.stringify({
          status: 'ok',
          service: 'vaaniflow-backend',
          version: '0.1.0',
          phase: 'phase-1',
        }),
        { status: 200 },
      );
    }
    if (unauthorized) {
      return new Response(
        JSON.stringify({
          error: { code: 'unauthorized', message: 'Invalid or missing session token.' },
        }),
        { status: 401 },
      );
    }
    if (url.endsWith('/api/v1/system/status')) {
      return new Response(JSON.stringify(sysStatus), { status: 200 });
    }
    if (url.endsWith('/api/v1/providers/status')) {
      return new Response(JSON.stringify(provStatus), { status: 200 });
    }
    if (url.endsWith('/api/v1/settings') && (!init?.method || init.method === 'GET')) {
      return new Response(JSON.stringify(storedSettings), { status: 200 });
    }
    if (url.endsWith('/api/v1/settings') && init?.method === 'PATCH') {
      if (failPatch) {
        return new Response(
          JSON.stringify({
            error: { code: 'validation_error', message: 'Cloud mode blocked by Privacy Mode.' },
          }),
          { status: 422 },
        );
      }
      const body = JSON.parse(String(init.body)) as Partial<AppSettings>;
      storedSettings = { ...storedSettings, ...body };
      return new Response(JSON.stringify(storedSettings), { status: 200 });
    }
    if (url.endsWith('/api/v1/stt/models')) {
      return new Response(
        JSON.stringify({
          models_dir: 'C:\\Users\\Test\\AppData\\Local\\VaaniFlow\\models',
          free_disk_mb: 24000,
          active_model_id: null,
          engine: {
            engine: 'faster-whisper',
            device: 'cpu',
            compute_type: 'int8',
            cpu_threads: 4,
            offline_only: true,
            model_loaded: false,
            loading: false,
            active_model_id: null,
            active_model_revision: null,
            load_duration_ms: null,
            idle_unload_seconds: 300,
          },
          models: [
            {
              id: 'base',
              display_name: 'Whisper Base (Multilingual INT8)',
              repo_id: 'Systran/faster-whisper-base',
              revision: 'main',
              approx_size_mb: 145,
              min_ram_gb: 3.0,
              multilingual: true,
              recommended: true,
              description: 'Recommended balance.',
              installed: false,
              active: false,
              installed_size_mb: 0,
              local_path: null,
            },
          ],
        }),
        { status: 200 },
      );
    }
    if (url.includes('/api/v1/transcripts') && (!init?.method || init.method === 'GET')) {
      return new Response(
        JSON.stringify({ items: [], total: 0, limit: 50, offset: 0 }),
        { status: 200 },
      );
    }
    return new Response(JSON.stringify({}), { status: 404 });
  });

  return {
    client: new VaaniFlowApiClient({
      baseUrl: 'http://127.0.0.1:8765',
      sessionToken: 'test-token',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    }),
    fetchImpl,
    setConnected: (next: boolean) => {
      connected = next;
    },
    setUnauthorized: (next: boolean) => {
      unauthorized = next;
    },
    setFailPatch: (next: boolean) => {
      failPatch = next;
    },
  };
}

describe('VaaniFlow App (Phase 7.2)', () => {
  it('renders simplified 4-item navigation and preserves all secondary views', async () => {
    const user = userEvent.setup();
    const { client } = buildMockClient({ connected: true });

    render(<App apiClient={client} />);

    await waitFor(() => {
      expect(screen.getByTestId('backend-status-indicator')).toHaveTextContent('Ready');
    });
    const nav = screen.getByRole('navigation', { name: 'Primary navigation' });
    expect(within(nav).getByRole('button', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: /Start recording/i })).toBeInTheDocument();
    expect(screen.getByText(/Made by Raunak Sharma/i)).toBeInTheDocument();

    // History
    await user.click(within(nav).getByRole('button', { name: 'History' }));
    await waitFor(() => {
      expect(screen.getByText(/No transcriptions recorded yet/i)).toBeInTheDocument();
    });

    // About
    await user.click(within(nav).getByRole('button', { name: 'About' }));
    await waitFor(() => {
      expect(screen.getByText('Raunak Sharma')).toBeInTheDocument();
      expect(screen.getByText(/Creator & Developer/i)).toBeInTheDocument();
    });

    // Settings -> Personal Dictionary, Writing Modes, System Health & Diagnostics
    await user.click(within(nav).getByRole('button', { name: 'Settings' }));
    await waitFor(() => {
      expect(screen.getByLabelText(/Preferred Language/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Personal Dictionary' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Personal Dictionary' })).toBeInTheDocument();
    });

    await user.click(within(nav).getByRole('button', { name: 'Settings' }));
    await user.click(await screen.findByRole('button', { name: 'Writing Modes' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Writing Modes' })).toBeInTheDocument();
    });

    await user.click(within(nav).getByRole('button', { name: 'Settings' }));
    await user.click(await screen.findByRole('button', { name: 'System Health & Diagnostics' }));
    await waitFor(() => {
      expect(screen.getByText(/SQLite Ready/i)).toBeInTheDocument();
      expect(screen.getByText('Faster Whisper (CPU INT8)')).toBeInTheDocument();
    });
  });

  it('shows disconnected state and recovers when backend comes back online', async () => {
    const user = userEvent.setup();
    const { client, setConnected } = buildMockClient({ connected: false });

    render(<App apiClient={client} />);

    await waitFor(() => {
      expect(screen.getByTestId('backend-status-indicator')).toHaveTextContent(
        'Offline service unavailable',
      );
    });

    const nav = screen.getByRole('navigation', { name: 'Primary navigation' });
    await user.click(within(nav).getByRole('button', { name: 'Settings' }));
    await user.click(await screen.findByRole('button', { name: 'System Health & Diagnostics' }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Cannot reach the local VaaniFlow backend/i);
    });

    setConnected(true);
    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => {
      expect(screen.getByTestId('backend-status-indicator')).toHaveTextContent('Ready');
      expect(screen.getByText(/SQLite Ready/i)).toBeInTheDocument();
    });
  });

  it('shows clear token guidance when backend returns 401 unauthorized', async () => {
    const user = userEvent.setup();
    const { client } = buildMockClient({ connected: true, unauthorized: true });

    render(<App apiClient={client} />);

    await waitFor(() => {
      expect(screen.getByTestId('backend-status-indicator')).toHaveTextContent('Ready');
    });

    const nav = screen.getByRole('navigation', { name: 'Primary navigation' });
    await user.click(within(nav).getByRole('button', { name: 'Settings' }));
    await user.click(await screen.findByRole('button', { name: 'System Health & Diagnostics' }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/valid session token is required/i);
    });
  });

  it('switches theme, toggles sidebar, and persists settings update via API client', async () => {
    const user = userEvent.setup();
    const { client, fetchImpl } = buildMockClient({ connected: true });

    render(<App apiClient={client} />);

    await waitFor(() => {
      expect(screen.getByTestId('backend-status-indicator')).toHaveTextContent('Ready');
    });

    // Sidebar collapse / expand accessibility
    const collapseBtn = screen.getByRole('button', { name: /Collapse sidebar/i });
    await user.click(collapseBtn);
    const expandBtn = await screen.findByRole('button', { name: /Expand sidebar/i });
    expect(expandBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(expandBtn);

    await user.click(within(screen.getByRole('navigation', { name: 'Primary navigation' })).getByRole('button', { name: 'Settings' }));
    const langSelect = await screen.findByLabelText(/Preferred Language/i);
    await user.selectOptions(langSelect, 'hi');

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Language preference saved.');
    });

    expect(fetchImpl).toHaveBeenCalledWith(
      'http://127.0.0.1:8765/api/v1/settings',
      expect.objectContaining({ method: 'PATCH' }),
    );

    const privacySwitch = screen.getByRole('switch', { name: /Privacy Mode/i });
    expect(privacySwitch).toHaveAttribute('aria-checked', 'true');

    await user.click(screen.getByRole('button', { name: /Switch theme/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('surfaces backend settings validation errors via accessible alert', async () => {
    const user = userEvent.setup();
    const { client } = buildMockClient({ connected: true, failPatch: true });

    render(<App apiClient={client} />);

    await waitFor(() => {
      expect(screen.getByTestId('backend-status-indicator')).toHaveTextContent('Ready');
    });

    await user.click(within(screen.getByRole('navigation', { name: 'Primary navigation' })).getByRole('button', { name: 'Settings' }));
    const modeSelect = await screen.findByLabelText(/Preferred Transcription Mode/i);
    await user.selectOptions(modeSelect, 'cloud');

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Cloud mode blocked by Privacy Mode/i);
    });
  });

  it('recovers from render errors using ErrorBoundary reset button', async () => {
    const user = userEvent.setup();
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    let shouldThrow = true;

    function MaybeCrash() {
      if (shouldThrow) throw new Error('Simulated UI failure');
      return <div>Recovered safely</div>;
    }

    render(
      <ErrorBoundary>
        <MaybeCrash />
      </ErrorBoundary>,
    );

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(screen.getByText('Simulated UI failure')).toBeInTheDocument();

    shouldThrow = false;
    await user.click(screen.getByRole('button', { name: /Try again/i }));
    expect(screen.getByText('Recovered safely')).toBeInTheDocument();
    consoleSpy.mockRestore();
  });

  it('resolves adaptive graphics quality and falls back cleanly without WebGL', () => {
    expect(resolveGraphicsQuality('auto', false)).toBe('disabled');
    expect(resolveGraphicsQuality('high', false)).toBe('disabled');
    expect(resolveGraphicsQuality('disabled', true)).toBe('disabled');
    expect(resolveGraphicsQuality('low', true)).toBe('low');
    expect(stepDownQuality('high')).toBe('balanced');
    expect(stepDownQuality('balanced')).toBe('low');
    expect(stepDownQuality('low')).toBe('low');
  });

  it('persists 3D graphics quality preference in Settings', async () => {
    const user = userEvent.setup();
    const { client } = buildMockClient({ connected: true });
    render(<App apiClient={client} />);

    await waitFor(() => {
      expect(screen.getByTestId('backend-status-indicator')).toHaveTextContent('Ready');
    });

    await user.click(
      within(screen.getByRole('navigation', { name: 'Primary navigation' })).getByRole('button', {
        name: 'Settings',
      }),
    );
    const qualitySelect = await screen.findByLabelText(/3D Graphics Quality/i);
    await user.selectOptions(qualitySelect, 'disabled');
    expect(window.localStorage.getItem('vaaniflow.graphicsQuality')).toBe('disabled');

    await user.click(
      within(screen.getByRole('navigation', { name: 'Primary navigation' })).getByRole('button', {
        name: 'Home',
      }),
    );
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Start recording/i })).toBeInTheDocument();
    });
  });

  it('validates global keyboard shortcuts and blocks reserved OS combos', () => {
    const ok = validateShortcutLocal('ctrl + shift + space');
    expect(ok.valid).toBe(true);
    expect(ok.normalized).toBe('Ctrl+Shift+Space');

    expect(validateShortcutLocal('Space').valid).toBe(false);
    expect(validateShortcutLocal('Ctrl+Alt+Delete').valid).toBe(false);
    expect(validateShortcutLocal('').valid).toBe(false);
  });
});
