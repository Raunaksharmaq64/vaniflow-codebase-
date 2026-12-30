import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, Loader2, Mic, Square, X } from 'lucide-react';
import {
  computeWaveformBars,
  smoothAmplitude,
  WAVEFORM_BAR_COUNT,
} from './audio/amplitudeSmoothing';
import { isTauriRuntime } from './services/nativeBridge';

type CapsuleStatus = 'recording' | 'processing' | 'inserting' | 'done' | 'error';

interface WidgetStatePayload {
  state: CapsuleStatus;
  message?: string;
}

interface WidgetAmplitudePayload {
  rms: number;
}

const CANVAS_CSS_W = 104;
const CANVAS_CSS_H = 24;

/**
 * Compact, ultra-lightweight native floating capsule (340×56px).
 * Zero Three.js, zero raw PCM transport — receives throttled (~25 Hz) scalar RMS events.
 * Uses HiDPI-scaled Canvas 2D with 28 bars, stops loop immediately when not recording.
 */
export function WidgetApp() {
  const [status, setStatus] = useState<CapsuleStatus>('recording');
  const [label, setLabel] = useState('Listening');
  const [seconds, setSeconds] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const smoothedRmsRef = useRef(0);
  const latestRmsRef = useRef(0);
  const historyRef = useRef<number[]>(new Array<number>(WAVEFORM_BAR_COUNT).fill(0));

  useEffect(() => {
    if (status !== 'recording') return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [status]);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void (async () => {
      const { listen } = await import('@tauri-apps/api/event');
      if (disposed) return;
      const u1 = await listen('vaaniflow://shortcut-start', () => {
        setSeconds(0);
        latestRmsRef.current = 0;
        smoothedRmsRef.current = 0;
        historyRef.current.fill(0);
        setStatus('recording');
        setLabel('Listening');
      });
      const u2 = await listen('vaaniflow://shortcut-stop', () => {
        latestRmsRef.current = 0;
        setStatus('processing');
        setLabel('Transcribing…');
      });
      const u3 = await listen<WidgetStatePayload>('vaaniflow://widget-state', (event) => {
        setStatus(event.payload.state);
        if (event.payload.message) {
          setLabel(event.payload.message);
        }
      });
      const u4 = await listen<WidgetAmplitudePayload>(
        'vaaniflow://widget-amplitude',
        (event) => {
          latestRmsRef.current = event.payload.rms;
        },
      );
      if (disposed) {
        u1();
        u2();
        u3();
        u4();
        return;
      }
      unlisten = () => {
        u1();
        u2();
        u3();
        u4();
      };
    })();
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  // HiDPI Canvas 2D waveform loop — active ONLY while status === 'recording'.
  useEffect(() => {
    if (status !== 'recording') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(CANVAS_CSS_W * dpr);
    canvas.height = Math.round(CANVAS_CSS_H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Honor reduced motion with a calm 10 Hz amplitude meter instead of freezing at zero.
    const frameIntervalMs = prefersReduced ? 100 : 33;

    let rafId = 0;
    let lastDraw = 0;
    const barColor =
      getComputedStyle(document.documentElement)
        .getPropertyValue('--vf-accent')
        .trim() || '#7775f5';

    const draw = (now: number) => {
      if (now - lastDraw >= frameIntervalMs) {
        lastDraw = now;
        const nextLevel = smoothAmplitude(smoothedRmsRef.current, latestRmsRef.current);
        smoothedRmsRef.current = nextLevel;
        const history = historyRef.current;
        history.shift();
        history.push(nextLevel);

        const bars = computeWaveformBars(history, WAVEFORM_BAR_COUNT);
        ctx.clearRect(0, 0, CANVAS_CSS_W, CANVAS_CSS_H);

        const gap = 1.8;
        const barW = Math.max(
          1.8,
          (CANVAS_CSS_W - gap * (WAVEFORM_BAR_COUNT - 1)) / WAVEFORM_BAR_COUNT,
        );
        ctx.fillStyle = barColor;

        for (let i = 0; i < bars.length; i++) {
          const bh = Math.max(3.5, (bars[i] ?? 0.16) * (CANVAS_CSS_H - 2));
          const x = i * (barW + gap);
          const y = (CANVAS_CSS_H - bh) / 2;
          ctx.globalAlpha = 0.45 + 0.55 * (bars[i] ?? 0.16);
          ctx.beginPath();
          ctx.roundRect(x, y, barW, bh, 1.25);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [status]);

  const stopNative = async () => {
    setStatus('processing');
    setLabel('Transcribing…');
    if (!isTauriRuntime()) return;
    const { emit } = await import('@tauri-apps/api/event');
    await emit('vaaniflow://widget-stop');
  };

  const hideNative = async () => {
    if (!isTauriRuntime()) return;
    const { emit } = await import('@tauri-apps/api/event');
    const { invoke } = await import('@tauri-apps/api/core');
    await emit('vaaniflow://widget-cancel');
    await invoke('hide_widget');
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');

  return (
    <div
      className="flex h-screen w-screen items-center justify-between gap-2 rounded-[10px] border border-vf-border-strong bg-vf-surface px-3 text-vf-text-primary transition-opacity duration-150 select-none"
      role="status"
      aria-live="polite"
    >
      <div className="flex min-w-0 items-center gap-2 text-[12px] font-medium">
        {status === 'recording' ? (
          <Mic className="h-3.5 w-3.5 shrink-0 text-vf-recording" aria-hidden="true" />
        ) : status === 'done' ? (
          <Check className="h-3.5 w-3.5 shrink-0 text-vf-success" aria-hidden="true" />
        ) : status === 'error' ? (
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-vf-error" aria-hidden="true" />
        ) : (
          <Loader2
            className="h-3.5 w-3.5 shrink-0 animate-spin text-vf-processing"
            aria-hidden="true"
          />
        )}
        <span className="truncate">{label}</span>
      </div>

      {status === 'recording' && (
        <canvas
          ref={canvasRef}
          style={{ width: `${CANVAS_CSS_W}px`, height: `${CANVAS_CSS_H}px` }}
          className="shrink-0"
          aria-hidden="true"
        />
      )}

      <span className="shrink-0 font-mono text-[11px] text-vf-text-secondary tabular-nums">
        {mm}:{ss}
      </span>

      <div className="flex shrink-0 items-center gap-1">
        {status === 'recording' && (
          <button
            type="button"
            onClick={() => void stopNative()}
            aria-label="Stop recording"
            className="inline-flex h-7 items-center gap-1 rounded-[6px] bg-vf-accent-fill px-2.5 text-[11.5px] font-medium text-white transition-colors duration-150 hover:bg-vf-accent-fill-hover"
          >
            <Square className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
            Stop
          </button>
        )}
        <button
          type="button"
          onClick={() => void hideNative()}
          aria-label="Cancel and hide"
          className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-vf-border text-vf-text-secondary transition-colors duration-150 hover:bg-vf-surface-hover hover:text-vf-text-primary"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
