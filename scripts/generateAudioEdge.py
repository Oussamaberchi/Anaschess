#!/usr/bin/env python3
"""
Zero-API-key fallback Arabic voice clip generator using Microsoft Edge TTS (`edge-tts`).

Prerequisites:
    pip install edge-tts

Usage:
    python3 scripts/generateAudioEdge.py

Reads all vocalized Arabic entries from `src/data/audioManifest.ts` and writes
`public/audio/{audioKey}.mp3` using the natural Arabic voice `ar-SA-ZariyahNeural`.
Existing `.mp3` files are skipped so custom/personal recordings are never overwritten.
"""

import asyncio
import os
import re
import sys
from pathlib import Path

try:
    import edge_tts
except ImportError:
    print("Error: `edge-tts` is not installed. Run: pip install edge-tts", file=sys.stderr)
    sys.exit(1)

ROOT_DIR = Path(__file__).resolve().parent.parent
MANIFEST_PATH = ROOT_DIR / "src" / "data" / "audioManifest.ts"
OUTPUT_DIR = ROOT_DIR / "public" / "audio"

VOICE = os.environ.get("EDGE_TTS_VOICE", "ar-SA-ZariyahNeural")
RATE = os.environ.get("EDGE_TTS_RATE", "-4%")
PITCH = os.environ.get("EDGE_TTS_PITCH", "+4Hz")

ENTRY_PATTERN = re.compile(
    r"key:\s*'([a-z0-9_]+)'[\s\S]*?textArVocalized:\s*'([^']+)'",
    re.MULTILINE,
)


def load_manifest_entries() -> list[tuple[str, str]]:
    source = MANIFEST_PATH.read_text(encoding="utf-8")
    entries = ENTRY_PATTERN.findall(source)
    if not entries:
        raise RuntimeError(f"Could not parse audio entries from {MANIFEST_PATH}")
    return entries


async def generate_all() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    entries = load_manifest_entries()
    print(f"Generating {len(entries)} Arabic voice clips with Edge TTS ({VOICE})...")

    generated = 0
    skipped = 0
    failed = 0

    for key, text_ar in entries:
        out_path = OUTPUT_DIR / f"{key}.mp3"
        if out_path.exists():
            print(f"  [skip] {key}.mp3 already exists")
            skipped += 1
            continue

        try:
            communicate = edge_tts.Communicate(text_ar, voice=VOICE, rate=RATE, pitch=PITCH)
            await communicate.save(str(out_path))
            print(f"  [ok]   {key}.mp3")
            generated += 1
        except Exception as exc:  # noqa: BLE001
            failed += 1
            print(f"  [fail] {key}: {exc}", file=sys.stderr)

    print(f"\nDone! generated={generated}, skipped={skipped}, failed={failed}")
    if failed > 0:
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(generate_all())
