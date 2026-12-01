# Records every cue line in js/cues.js as an MP3 in audio/cues/<activity>/,
# and writes audio/cues/manifest.json ({id: {text, frames}}), which the app uses
# to plan sessions and the tests use to catch missing or stale clips.
#
# Source: Microsoft Edge "read aloud" neural voices via the `edge-tts` package.
# No account, API key, payment or sign-in. Build-time only: the app plays the
# committed MP3s and has no runtime dependency on this.
#
#   python -m pip install "edge-tts>=7.3.1"   # 7.2.x gets a 403 (token scheme changed)
#   python audio/generate.py                  # from the repo root; only re-records changed lines
#   python audio/generate.py --all            # re-record everything (e.g. after changing VOICE)
#
# Voice: en-US-AvaNeural, slightly slowed. Chris chose it over the phone's
# built-in voice on 2026-11-30 ("the A voice is much much better").

import asyncio
import json
import os
import subprocess
import sys

import edge_tts

VOICE = "en-US-AvaNeural"
RATE = "-10%"

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "audio", "cues")
MANIFEST = os.path.join(OUT, "manifest.json")
FRAME_BYTES = 144
HEADER = bytes([0xFF, 0xF3, 0x64, 0xC4])


def list_clips():
    js = "import('./js/cues.js').then(m => process.stdout.write(JSON.stringify(m.allClips())))"
    raw = subprocess.check_output(["node", "--input-type=module", "-e", js], cwd=ROOT)
    return json.loads(raw)


def frames(path):
    b = open(path, "rb").read()
    if len(b) % FRAME_BYTES or any(b[i:i + 4] != HEADER for i in range(0, len(b), FRAME_BYTES)):
        raise SystemExit(f"{path}: not the expected 24 kHz mono 48 kbit/s CBR MP3; the app cannot join it")
    return len(b) // FRAME_BYTES


async def record(clip, sem):
    path = os.path.join(OUT, clip["id"] + ".mp3")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    async with sem:
        for attempt in range(3):
            try:
                await edge_tts.Communicate(clip["text"], VOICE, rate=RATE).save(path)
                break
            except Exception as e:  # transient websocket errors happen; retry
                if attempt == 2:
                    raise
                print("retry", clip["id"], e)
    print("recorded", clip["id"])


async def main():
    redo_all = "--all" in sys.argv
    clips = list_clips()
    old = json.load(open(MANIFEST)) if os.path.exists(MANIFEST) else {}
    todo = [c for c in clips
            if redo_all
            or old.get(c["id"], {}).get("text") != c["text"]
            or not os.path.exists(os.path.join(OUT, c["id"] + ".mp3"))]
    sem = asyncio.Semaphore(6)
    await asyncio.gather(*(record(c, sem) for c in todo))

    # drop clips whose line no longer exists
    keep = {c["id"] for c in clips}
    for act in os.listdir(OUT):
        d = os.path.join(OUT, act)
        if not os.path.isdir(d):
            continue
        for f in os.listdir(d):
            if f.endswith(".mp3") and f"{act}/{f[:-4]}" not in keep:
                os.remove(os.path.join(d, f))
                print("removed", f"{act}/{f}")

    manifest = {c["id"]: {"text": c["text"], "frames": frames(os.path.join(OUT, c["id"] + ".mp3"))}
                for c in clips}
    with open(MANIFEST, "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, ensure_ascii=False, indent=1)
    print(f"{len(todo)} recorded, {len(clips)} in manifest")


if __name__ == "__main__":
    asyncio.run(main())
