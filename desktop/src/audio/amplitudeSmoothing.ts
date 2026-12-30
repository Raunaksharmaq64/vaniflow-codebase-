/**
 * Lightweight, zero-dependency audio amplitude smoothing for the floating capsule.
 * Uses real RMS input with realistic laptop-mic sensitivity, fast attack, smooth release,
 * and silence gating. Never generates random/fake waveform data.
 */

export const WAVEFORM_BAR_COUNT = 28;
// Laptop microphones with autoGainControl=false often yield 0.008-0.06 RMS on speech.
export const SILENCE_THRESHOLD = 0.004;
const ATTACK_ALPHA = 0.72;
const RELEASE_ALPHA = 0.22;

/**
 * Perceptually map raw microphone RMS (typically 0..0.20 on unboosted laptop mics)
 * into a 0..1 visual amplitude where quiet, normal, and loud speech are clearly distinct.
 */
export function normalizeSpeechAmplitude(rawRms: number): number {
  const clamped = Number.isFinite(rawRms) ? Math.max(0, Math.min(1, rawRms)) : 0;
  if (clamped < SILENCE_THRESHOLD) return 0;
  const scaled = Math.min(1, (clamped - SILENCE_THRESHOLD) / 0.18);
  return Math.pow(scaled, 0.6);
}

export function smoothAmplitude(previous: number, incomingRms: number): number {
  const normalized = normalizeSpeechAmplitude(incomingRms);
  const alpha = normalized > previous ? ATTACK_ALPHA : RELEASE_ALPHA;
  return previous + (normalized - previous) * alpha;
}

/**
 * Compute normalized bar heights (0.16..1.0) from a rolling history buffer.
 * Center bars carry slightly higher weight for a natural speech envelope.
 * Resting floor (0.16) keeps all 28 bars clearly legible even during silence.
 */
export function computeWaveformBars(
  history: readonly number[],
  barCount: number = WAVEFORM_BAR_COUNT,
): number[] {
  const out = new Array<number>(barCount);
  const len = history.length;
  const half = (barCount - 1) / 2;

  for (let i = 0; i < barCount; i++) {
    const sample =
      len > 0 ? (history[Math.floor((i / barCount) * len)] ?? 0) : 0;
    const clamped = Math.max(0, Math.min(1, sample));
    const dist = half > 0 ? Math.abs(i - half) / half : 0;
    const centerWeight = 0.6 + 0.4 * (1 - dist * dist);
    out[i] = Math.max(0.16, Math.min(1, 0.16 + clamped * 0.84 * centerWeight));
  }

  return out;
}

export function validateExternalDeveloperUrl(raw: string): boolean {
  const ALLOWLIST = new Set([
    'https://raunaksharmaq64.github.io/portfolieo/',
    'https://github.com/raunaksharmaq64',
  ]);
  return ALLOWLIST.has(raw.trim());
}
