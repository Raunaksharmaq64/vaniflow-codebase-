import type { ModelItem, PreferredLanguage } from '../types/api';

/**
 * Deterministic, offline-first model router for VaaniFlow.
 * Prevents accidentally running Whisper Small on Hinglish (causes English translation)
 * or Hinglish Swift on pure English (causes phonetic garbling).
 */
const LANGUAGE_PREFERENCE_ORDER: Record<PreferredLanguage, readonly string[]> = {
  en: ['small', 'base', 'tiny', 'hinglish-swift'],
  'hi-en': ['hinglish-swift', 'small', 'base', 'tiny'],
  hi: ['small', 'base', 'tiny', 'hinglish-swift'],
};

export function selectModelForLanguage(
  language: PreferredLanguage,
  models: readonly ModelItem[],
  fallbackModelId = 'small',
): string {
  const installedIds = new Set(models.filter((m) => m.installed).map((m) => m.id));
  if (installedIds.size === 0) {
    return fallbackModelId;
  }

  for (const preferred of LANGUAGE_PREFERENCE_ORDER[language]) {
    if (installedIds.has(preferred)) {
      return preferred;
    }
  }

  return models.find((m) => m.installed)?.id ?? fallbackModelId;
}
