import { lazy, Suspense, useCallback, useEffect, useState, type MutableRefObject } from 'react';
import type { LiveAudioTelemetry } from '../hooks/useVoiceRecorder';
import { VaaniSculptureFallback } from './fallbacks/VaaniSculptureFallback';
import {
  stepDownQuality,
  type ResolvedGraphicsQuality,
} from './quality/graphicsQuality';

const LazySculpture3D = lazy(() => import('./scenes/VaaniSculpture3D'));

interface VaaniSculptureProps {
  quality: ResolvedGraphicsQuality;
  isDark: boolean;
  audioLevelRef?: MutableRefObject<LiveAudioTelemetry>;
  isRecording?: boolean;
  isProcessing?: boolean;
  onQualityDowngrade?: (next: ResolvedGraphicsQuality) => void;
}

/**
 * Safe lazy-loading boundary for the VaaniFlow 3D acoustic resonator.
 * Never loads Three.js when quality is "disabled" or WebGL is unsupported.
 */
export function VaaniSculpture({
  quality,
  isDark,
  audioLevelRef,
  isRecording = false,
  isProcessing = false,
  onQualityDowngrade,
}: VaaniSculptureProps) {
  const [runtimeQuality, setRuntimeQuality] = useState<ResolvedGraphicsQuality>(quality);
  const [webglLost, setWebglLost] = useState(false);

  useEffect(() => {
    setRuntimeQuality(quality);
    setWebglLost(false);
  }, [quality]);

  const handleContextLost = useCallback(() => {
    setWebglLost(true);
  }, []);

  const handleSlowFrames = useCallback(() => {
    setRuntimeQuality((prev) => {
      const next = stepDownQuality(prev);
      if (next !== prev) onQualityDowngrade?.(next);
      return next;
    });
  }, [onQualityDowngrade]);

  if (runtimeQuality === 'disabled' || webglLost) {
    return <VaaniSculptureFallback />;
  }

  return (
    <div className="relative aspect-square w-[min(268px,100%)] max-w-[268px]">
      <Suspense fallback={<VaaniSculptureFallback compact />}>
        <LazySculpture3D
          quality={runtimeQuality}
          isDark={isDark}
          audioLevelRef={audioLevelRef}
          isRecording={isRecording}
          isProcessing={isProcessing}
          onContextLost={handleContextLost}
          onSustainedSlowFrames={handleSlowFrames}
        />
      </Suspense>
    </div>
  );
}
