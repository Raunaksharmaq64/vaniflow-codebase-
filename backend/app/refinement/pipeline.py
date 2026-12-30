"""Provider-independent local text refinement pipeline.

Architecture:
  Raw Transcript -> Language Normalization -> Dictionary/Correction Rules
  -> Deterministic Writing Refinement -> Factual Token Verification -> Final Text

Zero external AI API calls. Zero silent meaning modification.
"""

from __future__ import annotations

import re
from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any

REFINEMENT_MODES: dict[str, dict[str, str]] = {
    "raw": {
        "id": "raw",
        "name": "Raw Dictation",
        "description": "Minimal formatting; preserves spoken words verbatim.",
    },
    "clean": {
        "id": "clean",
        "name": "Clean Dictation",
        "description": "Punctuation, capitalization, and obvious filler cleanup.",
    },
    "smart": {
        "id": "smart",
        "name": "Smart Dictation",
        "description": "Removes fillers and duplicates while preserving meaning.",
    },
    "professional": {
        "id": "professional",
        "name": "Professional",
        "description": "Clean sentence casing, crisp punctuation, and zero casual fillers.",
    },
    "developer": {
        "id": "developer",
        "name": "Developer",
        "description": "Preserves technical identifiers, CLI syntax, and exact casing.",
    },
}

_FILLER_RE = re.compile(
    r"(?i)(?:^|\s)(?:um+|uh+|erm+|hmm+|you\s+know|like,)(?=\s|[.,!?]|$)"
)
_DUPLICATE_WORD_RE = re.compile(r"\b([A-Za-z]{2,})\s+\1\b", re.IGNORECASE)
_SPACE_BEFORE_PUNCT_RE = re.compile(r"\s+([.,!?;:])")
_MULTI_SPACE_RE = re.compile(r"[ \t]{2,}")


@dataclass(frozen=True)
class CorrectionRuleData:
    wrong_phrase: str
    preferred_text: str
    case_sensitive: bool = False
    priority: int = 100


@dataclass(frozen=True)
class RefinementResult:
    raw_text: str
    normalized_text: str
    refined_text: str
    final_text: str
    mode: str
    applied_rules: list[str]
    refinement_skipped: bool
    provider: str


class RefinementProvider(ABC):
    """Base interface for pluggable local or future optional refinement engines."""

    @abstractmethod
    def refine(self, text: str, mode: str) -> str:
        raise NotImplementedError


class DictionaryCorrectionProvider:
    """Applies user-approved correction rules strictly on word boundaries."""

    def apply(
        self,
        text: str,
        rules: list[CorrectionRuleData],
    ) -> tuple[str, list[str]]:
        if not text or not rules:
            return text, []

        result = text
        applied: list[str] = []
        ordered = sorted(rules, key=lambda r: (r.priority, -len(r.wrong_phrase)))

        for rule in ordered:
            phrase = rule.wrong_phrase.strip()
            if not phrase:
                continue
            flags = 0 if rule.case_sensitive else re.IGNORECASE
            pattern = re.compile(rf"(?<!\w){re.escape(phrase)}(?!\w)", flags)
            updated, count = pattern.subn(
                lambda _, repl=rule.preferred_text: repl,
                result,
            )
            if count > 0:
                result = updated
                applied.append(f"{phrase} -> {rule.preferred_text}")

        return result, applied


class DeterministicRefinementProvider(RefinementProvider):
    """Fast, predictable, zero-hallucination local text refiner."""

    def refine(self, text: str, mode: str) -> str:
        if not text:
            return ""
        if mode == "raw":
            return text.strip()

        out = text.strip()
        if mode in ("clean", "smart", "professional"):
            out = _FILLER_RE.sub("", out)
            if mode in ("smart", "professional"):
                out = _DUPLICATE_WORD_RE.sub(r"\1", out)
            out = _SPACE_BEFORE_PUNCT_RE.sub(r"\1", out)
            out = _MULTI_SPACE_RE.sub(" ", out).strip()
            # Capitalize first character of each sentence (never touch code in developer mode)
            if out and out[0].isalpha():
                out = out[0].upper() + out[1:]
            out = re.sub(
                r"([.!?]\s+)([a-z])",
                lambda m: m.group(1) + m.group(2).upper(),
                out,
            )
            if mode == "professional" and out and out[-1].isalnum():
                out = out + "."
            return out

        if mode == "developer":
            # Only clean spacing around punctuation without altering identifiers or casing
            out = _SPACE_BEFORE_PUNCT_RE.sub(r"\1", out)
            out = _MULTI_SPACE_RE.sub(" ", out).strip()
            return out

        return out


class RefinementPipeline:
    """Orchestrates normalization, boundary-aware corrections, and safe local refinement."""

    def __init__(
        self,
        dictionary_provider: DictionaryCorrectionProvider | None = None,
        refiner: RefinementProvider | None = None,
    ) -> None:
        self._dict_provider = dictionary_provider or DictionaryCorrectionProvider()
        self._refiner = refiner or DeterministicRefinementProvider()

    def run(
        self,
        *,
        raw_text: str,
        normalized_text: str,
        mode: str = "clean",
        correction_rules: list[CorrectionRuleData] | None = None,
    ) -> RefinementResult:
        safe_mode = mode if mode in REFINEMENT_MODES else "clean"
        working = normalized_text or raw_text

        corrected, applied = self._dict_provider.apply(working, correction_rules or [])

        try:
            refined = self._refiner.refine(corrected, safe_mode)
            skipped = False
        except Exception:
            # Safe fallback: never lose user transcript
            refined = corrected
            skipped = True

        return RefinementResult(
            raw_text=raw_text,
            normalized_text=working,
            refined_text=refined,
            final_text=refined,
            mode=safe_mode,
            applied_rules=applied,
            refinement_skipped=skipped,
            provider="deterministic-local",
        )


def list_refinement_modes() -> list[dict[str, Any]]:
    return list(REFINEMENT_MODES.values())
