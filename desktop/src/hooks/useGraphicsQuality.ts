import { useCallback, useMemo, useState } from 'react';
import {
  detectWebGLSupport,
  loadGraphicsQualityPreference,
  resolveGraphicsQuality,
  saveGraphicsQualityPreference,
  type GraphicsQualityMode,
  type ResolvedGraphicsQuality,
} from '../graphics/quality/graphicsQuality';

export function useGraphicsQuality() {
  const [preference, setPreference] = useState<GraphicsQualityMode>(() =>
    loadGraphicsQualityPreference(),
  );
  const hasWebGL = useMemo(() => detectWebGLSupport(), []);
  const resolved: ResolvedGraphicsQuality = useMemo(
    () => resolveGraphicsQuality(preference, hasWebGL),
    [preference, hasWebGL],
  );

  const updatePreference = useCallback((next: GraphicsQualityMode) => {
    setPreference(next);
    saveGraphicsQualityPreference(next);
  }, []);

  return {
    preference,
    resolved,
    hasWebGL,
    updatePreference,
  };
}
