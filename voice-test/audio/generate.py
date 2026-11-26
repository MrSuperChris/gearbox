# Regenerates the pre-recorded natural-voice cues used by voice-test.html.
#
# Source: Microsoft Edge "read aloud" neural voices via the `edge-tts` package.
# This needs NO account, NO API key, NO payment and NO sign-in — it is the same
# anonymous read-aloud endpoint Edge uses. Run it only to rebuild the .mp3 files;
# the test page itself just plays the committed static .mp3s and depends on nothing.
#
#   python -m pip install "edge-tts>=7.3.1"   # 7.2.x gets a 403 (token scheme changed)
#   python generate.py
#
# Voice: en-US-AvaNeural (warm, calm, natural). Rate nudged slightly slower for a
# meditative read. The five lines are REAL Gearbox cues copied from js/cues.js.

import asyncio
import edge_tts

VOICE = "en-US-AvaNeural"
RATE = "-10%"

# (filename, cue text) — verbatim from js/cues.js
CUES = [
    ("01-walking-open",
     "Start walking at your own pace. Let the rhythm settle before you think about anything."),
    ("02-walking-hear",
     "Pick out the sounds around you — the farthest one, then the nearest, then the quietest."),
    ("03-dishes-touch",
     "Feel the temperature of the water on your hands — exactly how warm, right now."),
    ("04-stretching-body",
     "Find the edge of the stretch — clear enough to feel, easy enough to breathe."),
    ("05-walking-close",
     "Ease to a stop. Notice how the whole body feels now, different from when you began."),
]


async def main():
    for name, text in CUES:
        out = f"{name}.mp3"
        await edge_tts.Communicate(text, VOICE, rate=RATE).save(out)
        print("wrote", out)


if __name__ == "__main__":
    asyncio.run(main())
