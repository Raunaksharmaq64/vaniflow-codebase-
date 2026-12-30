"""Reproducible offline Phase 4 benchmark harness for VaaniFlow.

Compares Faster Whisper tiny, base, and small (CPU INT8, local_files_only=True)
across inference profiles (fast, balanced, accuracy), audio enhancement (on/off),
and language strategies. Measures cold/warm load latency, transcription latency,
real-time factor (RTF), process RSS memory delta, WER, and CER.

Usage:
  backend\\.venv\\Scripts\\python.exe scripts\\benchmark_phase4.py --manifest <path>
"""

from __future__ import annotations

import argparse
import gc
import json
import os
import re
import sys
import time
from pathlib import Path
from typing import Any

# Ensure backend package is importable when run from repo root
REPO_ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = REPO_ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")

from app.audio.enhancement import enhance_audio  # noqa: E402
from app.audio.processing import decode_and_preprocess_audio  # noqa: E402
from app.stt.engine import FasterWhisperEngine  # noqa: E402
from app.stt.models import ModelManager  # noqa: E402
from app.stt.profiles import get_inference_profile  # noqa: E402


def _normalize_for_eval(text: str) -> str:
    cleaned = text.lower().strip()
    cleaned = re.sub(r"[^\w\s\u0900-\u097f]", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def _edit_distance(seq_a: list[str], seq_b: list[str]) -> int:
    n, m = len(seq_a), len(seq_b)
    if n == 0:
        return m
    if m == 0:
        return n
    prev = list(range(m + 1))
    for i in range(1, n + 1):
        curr = [i] + [0] * m
        for j in range(1, m + 1):
            cost = 0 if seq_a[i - 1] == seq_b[j - 1] else 1
            curr[j] = min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
        prev = curr
    return prev[m]


def compute_wer_cer(reference: str, hypothesis: str) -> tuple[float | None, float | None]:
    ref_norm = _normalize_for_eval(reference)
    hyp_norm = _normalize_for_eval(hypothesis)
    if not ref_norm:
        return None, None
    ref_words = ref_norm.split()
    hyp_words = hyp_norm.split()
    wer = _edit_distance(ref_words, hyp_words) / max(1, len(ref_words))
    cer = _edit_distance(list(ref_norm), list(hyp_norm)) / max(1, len(ref_norm))
    return round(wer * 100, 2), round(cer * 100, 2)


def _get_rss_mb() -> float:
    try:
        import ctypes
        from ctypes import wintypes

        class PROCESS_MEMORY_COUNTERS(ctypes.Structure):
            _fields_ = [
                ("cb", wintypes.DWORD),
                ("PageFaultCount", wintypes.DWORD),
                ("PeakWorkingSetSize", ctypes.c_size_t),
                ("WorkingSetSize", ctypes.c_size_t),
                ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
                ("QuotaPagedPoolUsage", ctypes.c_size_t),
                ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
                ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
                ("PagefileUsage", ctypes.c_size_t),
                ("PeakPagefileUsage", ctypes.c_size_t),
            ]

        counters = PROCESS_MEMORY_COUNTERS()
        counters.cb = ctypes.sizeof(counters)
        handle = ctypes.windll.kernel32.GetCurrentProcess()
        if ctypes.windll.psapi.GetProcessMemoryInfo(
            handle, ctypes.byref(counters), counters.cb
        ):
            return round(counters.WorkingSetSize / (1024 * 1024), 1)
    except Exception:
        pass
    return 0.0


def run_benchmark(
    models_dir: Path,
    manifest_path: Path,
    models: list[str],
    profiles: list[str],
    enhance_modes: list[bool],
    output_json: Path | None = None,
) -> dict[str, Any]:
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    samples: list[dict[str, Any]] = manifest["samples"]
    manager = ModelManager(models_dir)
    results: dict[str, Any] = {
        "models_dir": str(models_dir),
        "sample_count": len(samples),
        "runs": [],
    }

    for model_id in models:
        if not manager.is_installed(model_id):
            print(f"[SKIP] Model '{model_id}' not installed in {models_dir}")
            continue

        engine = FasterWhisperEngine(manager, cpu_threads=4, compute_type="int8")
        rss_before = _get_rss_mb()

        t0 = time.perf_counter()
        engine.load_model(model_id)
        cold_load_ms = round((time.perf_counter() - t0) * 1000, 1)
        rss_loaded = _get_rss_mb()

        t1 = time.perf_counter()
        engine.load_model(model_id)
        warm_load_ms = round((time.perf_counter() - t1) * 1000, 1)

        model_entry: dict[str, Any] = {
            "model_id": model_id,
            "size_mb": round(manager.get_dir_size_bytes(model_id) / (1024 * 1024), 1),
            "cold_load_ms": cold_load_ms,
            "warm_load_ms": warm_load_ms,
            "rss_before_mb": rss_before,
            "rss_loaded_mb": rss_loaded,
            "rss_delta_mb": round(rss_loaded - rss_before, 1),
            "configs": [],
        }

        print(
            f"\n=== MODEL: {model_id} (size={model_entry['size_mb']} MB, "
            f"cold={cold_load_ms} ms, warm={warm_load_ms} ms, "
            f"RSS={rss_before}->{rss_loaded} MB) ==="
        )

        for profile_id in profiles:
            profile = get_inference_profile(profile_id)
            for enhance_on in enhance_modes:
                cfg_items: list[dict[str, Any]] = []
                wer_vals: list[float] = []
                cer_vals: list[float] = []
                lat_vals: list[float] = []
                rtf_vals: list[float] = []
                hallucinations = 0
                peak_rss = rss_loaded

                for sample in samples:
                    wav_path = Path(sample["path"])
                    raw_bytes = wav_path.read_bytes()
                    processed = decode_and_preprocess_audio(raw_bytes, content_type="audio/wav")
                    enh_applied = False
                    if enhance_on and not processed.is_silent:
                        processed, enh_rep = enhance_audio(processed)
                        enh_applied = enh_rep.applied

                    res = engine.transcribe(
                        processed,
                        model_id=model_id,
                        language=sample.get("language", "en"),
                        vad_filter=True,
                        profile=profile,
                    )
                    rss_now = _get_rss_mb()
                    peak_rss = max(peak_rss, rss_now)

                    ref = str(sample.get("reference", ""))
                    is_silence_case = sample.get("category") == "silence"
                    if is_silence_case:
                        if res.text.strip():
                            hallucinations += 1
                        wer, cer = None, None
                    else:
                        wer, cer = compute_wer_cer(ref, res.text)
                        if wer is not None:
                            wer_vals.append(wer)
                        if cer is not None:
                            cer_vals.append(cer)
                        lat_vals.append(res.processing_duration_ms)
                        rtf_vals.append(res.real_time_factor)

                    cfg_items.append(
                        {
                            "id": sample["id"],
                            "category": sample.get("category", "general"),
                            "language": sample.get("language", "en"),
                            "reference": ref,
                            "hypothesis": res.text,
                            "raw_text": res.raw_text,
                            "detected_language": res.detected_language,
                            "wer": wer,
                            "cer": cer,
                            "duration_s": res.audio_duration_seconds,
                            "latency_ms": res.processing_duration_ms,
                            "rtf": res.real_time_factor,
                            "enhanced": enh_applied,
                        }
                    )

                avg_wer = round(sum(wer_vals) / len(wer_vals), 2) if wer_vals else None
                avg_cer = round(sum(cer_vals) / len(cer_vals), 2) if cer_vals else None
                avg_lat = round(sum(lat_vals) / len(lat_vals), 1) if lat_vals else None
                avg_rtf = round(sum(rtf_vals) / len(rtf_vals), 3) if rtf_vals else None

                summary = {
                    "profile": profile_id,
                    "enhance_audio": enhance_on,
                    "avg_wer": avg_wer,
                    "avg_cer": avg_cer,
                    "avg_latency_ms": avg_lat,
                    "avg_rtf": avg_rtf,
                    "silence_hallucinations": hallucinations,
                    "peak_rss_mb": peak_rss,
                    "samples": cfg_items,
                }
                model_entry["configs"].append(summary)
                print(
                    f"  profile={profile_id:8s} enhance={str(enhance_on):5s} "
                    f"WER={avg_wer}% CER={avg_cer}% avg_lat={avg_lat}ms "
                    f"RTF={avg_rtf} hall={hallucinations} peak_rss={peak_rss}MB"
                )

        engine.unload_model()
        gc.collect()
        results["runs"].append(model_entry)

    if output_json:
        output_json.parent.mkdir(parents=True, exist_ok=True)
        output_json.write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")
        print(f"\nSaved full JSON results to {output_json}")

    return results


def main() -> None:
    parser = argparse.ArgumentParser(description="VaaniFlow Phase 4 offline STT benchmark.")
    parser.add_argument("--models-dir", default=r"D:\VaaniFlowData\models")
    parser.add_argument("--manifest", required=True)
    parser.add_argument("--models", default="tiny,base,small")
    parser.add_argument("--profiles", default="fast,balanced,accuracy")
    parser.add_argument("--enhance", default="true,false")
    parser.add_argument("--output", default="")
    args = parser.parse_args()

    run_benchmark(
        models_dir=Path(args.models_dir),
        manifest_path=Path(args.manifest),
        models=[m.strip() for m in args.models.split(",") if m.strip()],
        profiles=[p.strip() for p in args.profiles.split(",") if p.strip()],
        enhance_modes=[e.strip().lower() == "true" for e in args.enhance.split(",") if e.strip()],
        output_json=Path(args.output) if args.output else None,
    )


if __name__ == "__main__":
    main()
