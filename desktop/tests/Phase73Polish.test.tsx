import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  computeWaveformBars,
  normalizeSpeechAmplitude,
  smoothAmplitude,
  validateExternalDeveloperUrl,
  WAVEFORM_BAR_COUNT,
} from '../src/audio/amplitudeSmoothing';
import { LegalDocumentModal } from '../src/components/LegalDocumentModal';
import { AboutPage } from '../src/pages/AboutPage';

describe('Phase 7.3 — Widget smoothing, URL validation & offline legal docs', () => {
  it('applies silence gate, perceptual scaling, fast attack, and smooth release to RMS values', () => {
    expect(smoothAmplitude(0, 0.002)).toBe(0);
    // Quiet laptop-mic speech (~0.012 RMS) must now produce clearly visible movement
    const quiet = normalizeSpeechAmplitude(0.012);
    const normal = normalizeSpeechAmplitude(0.05);
    const loud = normalizeSpeechAmplitude(0.18);
    expect(quiet).toBeGreaterThan(0.1);
    expect(normal).toBeGreaterThan(quiet);
    expect(loud).toBeGreaterThan(normal);

    const attacked = smoothAmplitude(0, 0.15);
    expect(attacked).toBeGreaterThan(0.5);
    const released = smoothAmplitude(attacked, 0);
    expect(released).toBeGreaterThan(0);
    expect(released).toBeLessThan(attacked);
    expect(smoothAmplitude(0.5, Number.NaN)).toBeLessThan(0.5);
  });

  it('produces bounded normalized waveform bars', () => {
    const silent = computeWaveformBars(new Array<number>(WAVEFORM_BAR_COUNT).fill(0));
    expect(silent).toHaveLength(WAVEFORM_BAR_COUNT);
    expect(silent.every((v) => v >= 0.12 && v <= 1)).toBe(true);

    const loud = computeWaveformBars(new Array<number>(WAVEFORM_BAR_COUNT).fill(1));
    expect(Math.max(...loud)).toBeGreaterThan(0.99);
    expect(Math.max(...loud)).toBeLessThanOrEqual(1);
    expect(Math.max(...loud)).toBeGreaterThan(Math.max(...silent));
  });

  it('strictly allowlists verified external developer links', () => {
    expect(validateExternalDeveloperUrl('https://raunaksharmaq64.github.io/portfolieo/')).toBe(true);
    expect(validateExternalDeveloperUrl('https://github.com/raunaksharmaq64')).toBe(true);
    expect(validateExternalDeveloperUrl('javascript:alert(1)')).toBe(false);
    expect(validateExternalDeveloperUrl('https://evil.example.com')).toBe(false);
  });

  it('renders offline legal documents and supports Escape dismissal', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<LegalDocumentModal docId="privacy" onClose={onClose} />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Privacy Policy')).toBeInTheDocument();
    expect(screen.getByText(/Offline Copy/i)).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders Raunak Sharma profile and opens offline legal modals on AboutPage', async () => {
    const user = userEvent.setup();
    render(<AboutPage />);
    expect(screen.getByText('Raunak Sharma')).toBeInTheDocument();
    expect(screen.getByText('Speak naturally. Write effortlessly.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /View Portfolio/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /GitHub/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Terms & Conditions/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Draft — pending final developer review/i)).toBeInTheDocument();
  });
});
