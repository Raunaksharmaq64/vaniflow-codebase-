"""Generate real SHA-256 MODEL_MANIFEST.json, SBOM.json, and SHA256SUMS.txt."""

from __future__ import annotations

import hashlib
import json
import subprocess
import sys
from datetime import UTC, datetime
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
RELEASE_DIR = REPO_ROOT / "dist" / "releases" / "v0.1.0"
MODELS_ROOT = Path(r"D:\VaaniFlowData\models")


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def build_model_manifest() -> dict:
    specs = [
        {
            "id": "small",
            "display_name": "Whisper Small (Multilingual INT8)",
            "source_repo": "Systran/faster-whisper-small",
            "source_revision": "main",
            "format": "ctranslate2",
            "quantization": "int8",
            "languages": ["en", "hi", "hi-en"],
            "recommended_for": "Indian-accent English & technical vocabulary",
            "license": "MIT",
            "attribution": "OpenAI Whisper / Systran CTranslate2 conversion",
            "remote_download_supported": True,
        },
        {
            "id": "hinglish-swift",
            "display_name": "Hinglish Swift (Oriserve CT2 INT8)",
            "source_repo": "Oriserve/Whisper-Hindi2Hinglish-Swift",
            "source_revision": "main (locally converted from safetensors)",
            "format": "ctranslate2",
            "quantization": "int8",
            "languages": ["hi-en", "hi", "en"],
            "recommended_for": "Native Roman Hinglish output",
            "license": "Apache-2.0",
            "attribution": (
                "Oriserve (Oriserve/Whisper-Hindi2Hinglish-Swift), fine-tuned from "
                "openai/whisper-base; locally converted to CTranslate2 INT8"
            ),
            "remote_download_supported": False,
            "remote_download_note": (
                "BLOCKED: No official Oriserve CTranslate2 endpoint exists; requires "
                "user-approved HTTPS release hosting or verified local import."
            ),
        },
    ]

    entries = []
    for sp in specs:
        mdir = MODELS_ROOT / sp["id"]
        files = []
        total = 0
        for fp in sorted(mdir.iterdir()):
            if fp.is_file():
                sz = fp.stat().st_size
                total += sz
                files.append(
                    {
                        "name": fp.name,
                        "size_bytes": sz,
                        "sha256": sha256_file(fp),
                    }
                )
        entries.append(
            {
                **sp,
                "total_size_bytes": total,
                "total_size_mb": round(total / 1048576, 2),
                "files": files,
            }
        )

    return {
        "schema_version": 1,
        "app_version": "0.1.0",
        "generated_at": datetime.now(UTC).isoformat(),
        "offline_edition_models": ["small", "hinglish-swift"],
        "models": entries,
    }


def build_sbom() -> dict:
    py_freeze = subprocess.check_output(
        [sys.executable, "-m", "pip", "list", "--format=json"],
        text=True,
    )
    py_pkgs = json.loads(py_freeze)
    pkg_json = json.loads((REPO_ROOT / "desktop" / "package.json").read_text(encoding="utf-8"))
    return {
        "format": "vaaniflow-sbom-v1",
        "app_version": "0.1.0",
        "generated_at": datetime.now(UTC).isoformat(),
        "pytorch_included": any(p["name"].lower() == "torch" for p in py_pkgs),
        "python_packages": sorted(
            [{"name": p["name"], "version": p["version"]} for p in py_pkgs],
            key=lambda x: x["name"].lower(),
        ),
        "npm_production_dependencies": pkg_json.get("dependencies", {}),
        "npm_dev_dependencies": pkg_json.get("devDependencies", {}),
        "rust_crates_primary": [
            "tauri 2",
            "tauri-plugin-global-shortcut 2.4.1",
            "tauri-plugin-single-instance 2.5.5",
            "serde 1",
            "serde_json 1",
            "windows-sys 0.61.2",
        ],
    }


def main() -> None:
    lic_dir = RELEASE_DIR / "LICENSES"
    lic_dir.mkdir(parents=True, exist_ok=True)

    mm = build_model_manifest()
    (RELEASE_DIR / "MODEL_MANIFEST.json").write_text(json.dumps(mm, indent=2), encoding="utf-8")

    sbom = build_sbom()
    (RELEASE_DIR / "SBOM.json").write_text(json.dumps(sbom, indent=2), encoding="utf-8")

    readme_src = MODELS_ROOT / "hinglish-swift" / "README.md"
    if readme_src.is_file():
        (lic_dir / "Oriserve-Whisper-Hindi2Hinglish-Swift-README.md").write_bytes(
            readme_src.read_bytes()
        )

    rel_manifest = {
        "app_name": "VaaniFlow",
        "version": "0.1.0",
        "platform": "windows-x64",
        "generated_at": datetime.now(UTC).isoformat(),
        "editions": {
            "lite": {
                "target_installer": "VaaniFlow-Lite-v0.1.0-windows-x64-setup.exe",
                "built": False,
                "status": "BLOCKED",
                "reason": "PyInstaller standalone backend packaging not yet approved/installed.",
            },
            "offline": {
                "target_installer": "VaaniFlow-Offline-v0.1.0-windows-x64-setup.exe",
                "built": False,
                "status": "BLOCKED",
                "reason": (
                    "PyInstaller standalone backend packaging & offline WebView2/VC++ "
                    "redistribution validation pending."
                ),
            },
        },
        "code_signing": {
            "signed": False,
            "status": "BLOCKED",
            "reason": "No Authenticode signing certificate configured.",
        },
    }
    (RELEASE_DIR / "RELEASE_MANIFEST.json").write_text(
        json.dumps(rel_manifest, indent=2), encoding="utf-8"
    )

    lines = []
    for fp in sorted(RELEASE_DIR.rglob("*")):
        if fp.is_file() and fp.name != "SHA256SUMS.txt":
            rel = fp.relative_to(RELEASE_DIR).as_posix()
            lines.append(f"{sha256_file(fp)}  {rel}")
    (RELEASE_DIR / "SHA256SUMS.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")

    print("WROTE", len(lines), "checksummed artifacts in", RELEASE_DIR)
    for m in mm["models"]:
        print(f"  MODEL {m['id']}: {m['total_size_mb']} MB ({len(m['files'])} files)")


if __name__ == "__main__":
    main()
