import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VoiceEngineSetupModal } from '../src/components/VoiceEngineSetupModal';
import type { VaaniFlowApiClient } from '../src/services/apiClient';
import type { ModelItem } from '../src/types/api';

const SAMPLE_MODELS: ModelItem[] = [
  {
    id: 'tiny',
    display_name: 'Whisper Tiny (Multilingual INT8)',
    repo_id: 'Systran/faster-whisper-tiny',
    revision: 'main',
    approx_size_mb: 75,
    min_ram_gb: 2.0,
    multilingual: true,
    recommended: false,
    description: 'Fastest footprint.',
    installed: false,
    installed_size_mb: 0,
    local_path: null,
    active: false,
  },
  {
    id: 'base',
    display_name: 'Whisper Base (Multilingual INT8)',
    repo_id: 'Systran/faster-whisper-base',
    revision: 'main',
    approx_size_mb: 145,
    min_ram_gb: 3.0,
    multilingual: true,
    recommended: true,
    description: 'Balanced.',
    installed: false,
    installed_size_mb: 0,
    local_path: null,
    active: false,
  },
];

describe('VoiceEngineSetupModal (Option 1 + Option 3)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('downloads and loads selected offline model on Option 1', async () => {
    const user = userEvent.setup();
    const startModelDownload = vi.fn().mockResolvedValue({
      id: 'dl-1',
      model_id: 'base',
      status: 'downloading',
      message: 'Downloading...',
      created_at: '2026-12-30T00:00:00Z',
      completed_at: null,
      error: null,
    });
    const getDownloadStatus = vi.fn().mockResolvedValue({
      id: 'dl-1',
      model_id: 'base',
      status: 'completed',
      message: 'Done',
      created_at: '2026-12-30T00:00:00Z',
      completed_at: '2026-12-30T00:00:01Z',
      error: null,
    });
    const loadModel = vi.fn().mockResolvedValue({});
    const onRefreshModels = vi.fn().mockResolvedValue(undefined);
    const onSelectModelId = vi.fn();
    const onUpdateSettings = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    const apiClient = {
      startModelDownload,
      getDownloadStatus,
      loadModel,
      cancelModelDownload: vi.fn(),
    } as unknown as VaaniFlowApiClient;

    render(
      <VoiceEngineSetupModal
        apiClient={apiClient}
        models={SAMPLE_MODELS}
        onRefreshModels={onRefreshModels}
        onSelectModelId={onSelectModelId}
        onUpdateSettings={onUpdateSettings}
        onClose={onClose}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Download & Start Offline/i }));
    expect(startModelDownload).toHaveBeenCalledWith('base');

    await waitFor(
      () => {
        expect(getDownloadStatus).toHaveBeenCalledWith('dl-1');
        expect(loadModel).toHaveBeenCalledWith('base');
        expect(onUpdateSettings).toHaveBeenCalledWith({
          privacy_mode: true,
          transcription_mode: 'local',
        });
        expect(onClose).toHaveBeenCalled();
      },
      { timeout: 3000 },
    );
  });

  it('skips download and saves cloud mode preference on Option 3', async () => {
    const user = userEvent.setup();
    const startModelDownload = vi.fn();
    const onUpdateSettings = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    const apiClient = {
      startModelDownload,
      getDownloadStatus: vi.fn(),
      loadModel: vi.fn(),
      cancelModelDownload: vi.fn(),
    } as unknown as VaaniFlowApiClient;

    render(
      <VoiceEngineSetupModal
        apiClient={apiClient}
        models={SAMPLE_MODELS}
        onRefreshModels={vi.fn().mockResolvedValue(undefined)}
        onSelectModelId={vi.fn()}
        onUpdateSettings={onUpdateSettings}
        onClose={onClose}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Use Cloud Mode/i }));
    expect(startModelDownload).not.toHaveBeenCalled();
    expect(onUpdateSettings).toHaveBeenCalledWith({
      privacy_mode: false,
      transcription_mode: 'cloud',
    });
    expect(onClose).toHaveBeenCalled();
  });
});
