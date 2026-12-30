import { useEffect, useRef, type MutableRefObject } from 'react';
import type { LiveAudioTelemetry } from '../hooks/useVoiceRecorder';

interface LiveWaveformProps {
  audioLevelRef: MutableRefObject<LiveAudioTelemetry>;
  active: boolean;
  height?: number;
  className?: string;
}

/**
 * Lightweight Canvas 2D waveform driven exclusively by real microphone RMS history.
 * Draws a calm hairline baseline when idle — zero fake oscillating bars.
 */
export function LiveWaveform({
  audioLevelRef,
  active,
  height = 36,
  className = '',
}: LiveWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(canvas.clientWidth, 120);
      const h = height;
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, h);

      const style = getComputedStyle(document.documentElement);
      const accent = style.getPropertyValue('--vf-accent').trim() || '#7869e6';
      const muted = style.getPropertyValue('--vf-border-strong').trim() || '#393c46';

      const midY = h / 2;
      const history = audioLevelRef.current.peakHistory;
      const barCount = history.length;
      const step = width / barCount;
      const barWidth = Math.max(2, step * 0.54);

      if (!active) {
        ctx.fillStyle = muted;
        for (let i = 0; i < barCount; i++) {
          const x = i * step + (step - barWidth) / 2;
          ctx.fillRect(x, midY - 1, barWidth, 2);
        }
        return;
      }

      ctx.fillStyle = accent;
      for (let i = 0; i < barCount; i++) {
        const amp = Math.max(0.06, Math.min(1, history[i] ?? 0));
        const barH = Math.max(3, amp * (h - 6));
        const x = i * step + (step - barWidth) / 2;
        const y = midY - barH / 2;
        ctx.fillRect(x, y, barWidth, barH);
      }

      rafId = window.requestAnimationFrame(draw);
    };

    draw();
    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, [active, audioLevelRef, height]);

  return (
    <canvas
      ref={canvasRef}
      style={{ height: `${height}px` }}
      className={`block w-full ${className}`}
      aria-hidden="true"
    />
  );
}
