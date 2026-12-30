# -*- mode: python ; coding: utf-8 -*-
"""Reproducible PyInstaller onedir specification for VaaniFlow backend (PyTorch-free)."""

from pathlib import Path
from PyInstaller.utils.hooks import collect_all, collect_data_files

backend_dir = Path(SPECPATH)

datas = [(str(backend_dir / "migrations"), "migrations")]
binaries = []
hiddenimports = [
    "uvicorn.logging",
    "uvicorn.loops",
    "uvicorn.loops.auto",
    "uvicorn.protocols",
    "uvicorn.protocols.http",
    "uvicorn.protocols.http.auto",
    "uvicorn.lifespan",
    "uvicorn.lifespan.on",
]

for pkg in ("faster_whisper", "ctranslate2", "onnxruntime", "av", "tokenizers", "certifi"):
    d, b, h = collect_all(pkg)
    datas += d
    binaries += b
    hiddenimports += h

datas += collect_data_files("faster_whisper")

a = Analysis(
    [str(backend_dir / "sidecar_main.py")],
    pathex=[str(backend_dir)],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=["torch", "transformers", "safetensors", "pytest", "ruff", "tkinter"],
    noarchive=False,
)
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="vaaniflow-backend",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=False,
)

coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=False,
    name="vaaniflow-backend",
)
