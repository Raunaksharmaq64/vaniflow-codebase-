"""Lightweight deterministic Devanagari -> Roman Hinglish transliteration.

Zero external dependencies, zero PyTorch, zero LLM overhead.
Preserves embedded English words, numbers, URLs, and punctuation verbatim.
Note: Deterministic rule-based transliteration is fast and predictable, though
inherent Hindi schwa deletion ambiguities mean rare words may approximate pronunciation.
"""

from __future__ import annotations

import re

# High-frequency Hindustani phrases and tech loanwords mapped before word-level transliteration
_PHRASE_MAP: tuple[tuple[str, str], ...] = (
    ("फास्ट एपीआई", "FastAPI"),
    ("फास्टएपीआई", "FastAPI"),
    ("फुल स्टैक", "full stack"),
    ("फुलस्टैक", "full stack"),
    ("वॉइस टाइपिंग", "voice typing"),
    ("वॉयस टाइपिंग", "voice typing"),
    ("रेस्ट एपीआई", "REST API"),
    ("जेडब्ल्यूटी", "JWT"),
    ("पोस्टग्रेसक्यूएल", "PostgreSQL"),
    ("पोस्टग्रेस", "PostgreSQL"),
    ("वीएस कोड", "VS Code"),
)

# High-frequency Hindustani words and technical loanwords for natural Roman Hinglish spelling
_COMMON_WORDS: dict[str, str] = {
    "मैं": "main",
    "में": "mein",
    "मुझे": "mujhe",
    "मेरा": "mera",
    "मेरी": "meri",
    "मेरे": "mere",
    "तुम": "tum",
    "तुम्हारा": "tumhara",
    "तुम्हारी": "tumhari",
    "आप": "aap",
    "आपका": "aapka",
    "आपकी": "aapki",
    "हम": "hum",
    "हमारा": "hamara",
    "यह": "yeh",
    "ये": "ye",
    "वह": "woh",
    "वो": "wo",
    "है": "hai",
    "हैं": "hain",
    "हूँ": "hoon",
    "हूं": "hoon",
    "था": "tha",
    "थी": "thi",
    "थे": "the",
    "हो": "ho",
    "होगा": "hoga",
    "होगी": "hogi",
    "नहीं": "nahin",
    "नहि": "nahi",
    "ना": "na",
    "और": "aur",
    "या": "ya",
    "लेकिन": "lekin",
    "क्योंकि": "kyunki",
    "क्या": "kya",
    "कैसे": "kaise",
    "कैसा": "kaisa",
    "कब": "kab",
    "कहाँ": "kahan",
    "कहा": "kaha",
    "कौन": "kaun",
    "को": "ko",
    "का": "ka",
    "की": "ki",
    "के": "ke",
    "से": "se",
    "पर": "par",
    "ने": "ne",
    "भी": "bhi",
    "तो": "to",
    "ही": "hi",
    "एक": "ek",
    "दो": "do",
    "नाम": "naam",
    "काम": "kaam",
    "कर": "kar",
    "करना": "karna",
    "करने": "karne",
    "रहा": "raha",
    "रही": "rahi",
    "रहे": "rahe",
    "बना": "bana",
    "बनानी": "banani",
    "बनाना": "banana",
    "इस्तेमाल": "istemal",
    "नमस्ते": "namaste",
    "धन्यवाद": "dhanyawad",
    "शुक्रिया": "shukriya",
    "ठीक": "theek",
    "अच्छा": "accha",
    "बहुत": "bahut",
    "अभी": "abhi",
    "आज": "aaj",
    "कल": "kal",
    "अब": "ab",
    "बात": "baat",
    "सब": "sab",
    "कुछ": "kuch",
    "यहाँ": "yahan",
    "वहाँ": "wahan",
    "साथ": "saath",
    "लिए": "liye",
    "वाला": "wala",
    "वाली": "wali",
    "वाले": "wale",
    "चाहिए": "chahiye",
    "सकता": "sakta",
    "सकती": "sakti",
    "सकते": "sakte",
    "रौनक": "Raunak",
    "शर्मा": "Sharma",
    "वेबसाइट": "website",
    "एप्लीकेशन": "application",
    "एप्लिकेशन": "application",
    "ऐप": "app",
    "ऑफलाइन": "offline",
    "ऑनलाइन": "online",
    "ऑथेंटिकेशन": "authentication",
    "डेवलप": "develop",
    "डेवलपर": "developer",
    "डेटाबेस": "database",
    "बैकएंड": "backend",
    "फ्रंटएंड": "frontend",
    "एपीआई": "API",
    "पायथन": "Python",
    "रिएक्ट": "React",
    "टाइपस्क्रिप्ट": "TypeScript",
    "जावास्क्रिप्ट": "JavaScript",
    "डिक्शनरी": "dictionary",
    "माइक्रोफोन": "microphone",
    "ट्रांसक्रिप्शन": "transcription",
    "नोटपैड": "Notepad",
}

_VOWELS: dict[str, str] = {
    "अ": "a",
    "आ": "aa",
    "इ": "i",
    "ई": "ee",
    "उ": "u",
    "ऊ": "oo",
    "ऋ": "ri",
    "ए": "e",
    "ऐ": "ai",
    "ओ": "o",
    "औ": "au",
}

_MATRAS: dict[str, str] = {
    "ा": "aa",
    "ि": "i",
    "ी": "ee",
    "ु": "u",
    "ू": "oo",
    "ृ": "ri",
    "े": "e",
    "ै": "ai",
    "ो": "o",
    "ौ": "au",
}

_CONSONANTS: dict[str, str] = {
    "क": "k",
    "ख": "kh",
    "ग": "g",
    "घ": "gh",
    "ङ": "ng",
    "च": "ch",
    "छ": "chh",
    "ज": "j",
    "झ": "jh",
    "ञ": "ny",
    "ट": "t",
    "ठ": "th",
    "ड": "d",
    "ढ": "dh",
    "ण": "n",
    "त": "t",
    "थ": "th",
    "द": "d",
    "ध": "dh",
    "न": "n",
    "प": "p",
    "फ": "ph",
    "ब": "b",
    "भ": "bh",
    "म": "m",
    "य": "y",
    "र": "r",
    "ल": "l",
    "व": "v",
    "श": "sh",
    "ष": "sh",
    "स": "s",
    "ह": "h",
    "ळ": "l",
    "क़": "q",
    "ख़": "kh",
    "ग़": "gh",
    "ज़": "z",
    "ड़": "r",
    "ढ़": "rh",
    "फ़": "f",
}

_HALANT = "्"
_NUKTA = "़"
_ANUSVARA = "ं"
_CHANDRABINDU = "ँ"
_VISARGA = "ः"
_DANDA = "।"
_DEVANAGARI_WORD_RE = re.compile(r"[\u0900-\u097F]+")


def _transliterate_word(word: str) -> str:
    if word in _COMMON_WORDS:
        return _COMMON_WORDS[word]

    out: list[str] = []
    n = len(word)
    i = 0

    while i < n:
        ch = word[i]

        if ch == _DANDA:
            out.append(".")
            i += 1
            continue

        # Handle consonant + optional nukta
        if ch in _CONSONANTS:
            cons = ch
            if i + 1 < n and word[i + 1] == _NUKTA:
                combo = ch + _NUKTA
                out.append(_CONSONANTS.get(combo, _CONSONANTS[ch]))
                i += 2
            else:
                out.append(_CONSONANTS[cons])
                i += 1

            # Check following vowel sign / halant
            if i < n and word[i] == _HALANT:
                i += 1
            elif i < n and word[i] in _MATRAS:
                matra = word[i]
                # Simplify final long aa at end of word lightly
                out.append("a" if (matra == "ा" and i == n - 1) else _MATRAS[matra])
                i += 1
            elif i < n and word[i] in (_ANUSVARA, _CHANDRABINDU, _VISARGA):
                out.append("a")
            else:
                # Inherent schwa deletion at word end (e.g., कमल -> kamal, रौनक -> raunak)
                if i < n:
                    out.append("a")
            continue

        if ch in _VOWELS:
            out.append(_VOWELS[ch])
            i += 1
            continue

        if ch in _MATRAS:
            out.append(_MATRAS[ch])
            i += 1
            continue

        if ch in (_ANUSVARA, _CHANDRABINDU):
            out.append("n")
            i += 1
            continue

        if ch == _VISARGA:
            out.append("h")
            i += 1
            continue

        out.append(ch)
        i += 1

    return "".join(out)


def has_devanagari(text: str) -> bool:
    return bool(_DEVANAGARI_WORD_RE.search(text))


def devanagari_to_hinglish(text: str) -> str:
    """Convert Devanagari runs inside text to natural Roman Hinglish, preserving English/ASCII."""
    if not text:
        return ""
    working = text
    for src, target in _PHRASE_MAP:
        if src in working:
            working = working.replace(src, target)
    converted = _DEVANAGARI_WORD_RE.sub(lambda m: _transliterate_word(m.group(0)), working)
    return converted.replace(_DANDA, ".")
