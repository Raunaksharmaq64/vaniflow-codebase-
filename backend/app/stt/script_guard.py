"""Language-aware Unicode script validation for VaaniFlow outputs (Phase 7.4.3).

Prevents hallucinated Arabic/Urdu, Cyrillic, CJK, or other unexpected scripts
from being silently inserted into target applications in English or Roman Hinglish modes.
Does NOT strip characters and pretend recognition succeeded — flags suspicious output
so the engine can perform one safe retry or withhold external insertion.
"""

from __future__ import annotations

import re

# Unexpected scripts forbidden in English ('en') and Roman Hinglish ('hi-en') output
_UNEXPECTED_NON_LATIN_RE = re.compile(
    r"["
    r"\u0600-\u06FF"  # Arabic / Urdu
    r"\u0750-\u077F"  # Arabic Supplement
    r"\u08A0-\u08FF"  # Arabic Extended-A
    r"\uFB50-\uFDFF"  # Arabic Presentation Forms-A
    r"\uFE70-\uFEFF"  # Arabic Presentation Forms-B
    r"\u0400-\u04FF"  # Cyrillic
    r"\u0590-\u05FF"  # Hebrew
    r"\u0E00-\u0E7F"  # Thai
    r"\u3040-\u30FF"  # Japanese Hiragana / Katakana
    r"\u4E00-\u9FFF"  # CJK Unified Ideographs
    r"\uAC00-\uD7AF"  # Korean Hangul
    r"]"
)

_DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")


def has_unexpected_script(text: str, language: str | None) -> bool:
    """Return True if `text` contains unexpected scripts for the selected `language`."""
    if not text:
        return False
    if language in ("en", "hi-en", "hi"):
        return bool(_UNEXPECTED_NON_LATIN_RE.search(text))
    return False


def has_disallowed_devanagari(text: str, language: str | None) -> bool:
    """Return True if Devanagari appears when strict English or Roman Hinglish is required."""
    if not text:
        return False
    if language in ("en", "hi-en"):
        return bool(_DEVANAGARI_RE.search(text))
    return False


def validate_output_script(text: str, language: str | None) -> tuple[bool, str | None]:
    """Validate transcript script against selected language mode.

    Returns `(is_valid, reason)`. Never mutates or deletes text silently.
    """
    if has_unexpected_script(text, language):
        return False, "Unexpected non-target script detected (possible speech hallucination)."
    if language == "en" and has_disallowed_devanagari(text, language):
        return False, "Unexpected Devanagari script detected in English mode."
    return True, None
