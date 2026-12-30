export type GraphicsQualityMode = 'auto' | 'high' | 'balanced' | 'low' | 'disabled';
export type ResolvedGraphicsQuality = 'high' | 'balanced' | 'low' | 'disabled';

const STORAGE_KEY = 'vaaniflow.graphicsQuality';

export function loadGraphicsQualityPreference(): GraphicsQualityMode {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (
      raw === 'auto' ||
      raw === 'high' ||
      raw === 'balanced' ||
      raw === 'low' ||
      raw === 'disabled'
    ) {
      return raw;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return 'auto';
}

export function saveGraphicsQualityPreference(mode: GraphicsQualityMode): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Ignore storage access errors
  }
}

export function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false });
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_lose_context');
    if (ext) ext.loseContext();
    return true;
  } catch {
    return false;
  }
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Resolves user preference + device capability into an actual runtime quality tier.
 * Conservative defaults protect integrated GPUs (e.g., Ryzen 5 / 8 GB RAM).
 */
export function resolveGraphicsQuality(
  mode: GraphicsQualityMode,
  hasWebGL: boolean,
): ResolvedGraphicsQuality {
  if (mode === 'disabled' || !hasWebGL) return 'disabled';
  if (mode !== 'auto') return mode;

  if (prefersReducedMotion()) return 'low';

  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const cores = nav?.hardwareConcurrency ?? 4;
  const memory = (nav as (Navigator & { deviceMemory?: number }) | undefined)?.deviceMemory ?? 8;

  if (memory <= 4 || cores <= 2) return 'low';
  if (memory <= 8 || cores <= 6) return 'balanced';
  return 'high';
}

export interface QualityPresetConfig {
  dprCap: number;
  ringSegments: number;
  radialSegments: number;
  tickCount: number;
  antialias: boolean;
  frameIntervalMs: number;
}

export const QUALITY_PRESETS: Record<Exclude<ResolvedGraphicsQuality, 'disabled'>, QualityPresetConfig> = {
  high: {
    dprCap: 1.75,
    ringSegments: 96,
    radialSegments: 24,
    tickCount: 48,
    antialias: true,
    frameIntervalMs: 16,
  },
  balanced: {
    dprCap: 1.25,
    ringSegments: 64,
    radialSegments: 16,
    tickCount: 36,
    antialias: true,
    frameIntervalMs: 16,
  },
  low: {
    dprCap: 1.0,
    ringSegments: 40,
    radialSegments: 12,
    tickCount: 24,
    antialias: false,
    frameIntervalMs: 33,
  },
};

export function stepDownQuality(current: ResolvedGraphicsQuality): ResolvedGraphicsQuality {
  if (current === 'high') return 'balanced';
  if (current === 'balanced') return 'low';
  return current;
}
