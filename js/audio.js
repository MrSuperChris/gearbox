// Turns a session plan into ONE continuous MP3, played by a single <audio>
// element. Why one stream: Chris's Pixel keeps an ordinary audio track playing
// with the screen locked (voice-test, 2026-11-30), but a page that is silent
// for 30 s between clips relies on JS timers, which Chrome throttles once the
// screen is off. A single track needs no timers at all.
//
// All clips come out of edge-tts in one fixed format: MPEG-2 Layer III, 24 kHz,
// mono, 48 kbit/s, constant bitrate, no ID3 tag. Every frame is 144 bytes and
// holds 576 samples = 24 ms. So clips concatenate frame-for-frame, and silence
// is made here as frames with an empty side-info block (decodes to zeros).

export const FRAME_BYTES = 144;
export const FRAME_SEC = 576 / 24000; // 0.024
const HEADER = [0xff, 0xf3, 0x64, 0xc4]; // the header every edge-tts frame carries

const SILENT_FRAME = (() => {
  const f = new Uint8Array(FRAME_BYTES); // side info + main data all zero
  f.set(HEADER, 0);
  return f;
})();

// Count the frames in an MP3 clip, throwing if it is not the expected format
// (a different voice format would join into a broken stream).
export function frameCount(bytes) {
  if (bytes.length % FRAME_BYTES !== 0) throw new Error(`clip length ${bytes.length} is not whole ${FRAME_BYTES}-byte frames`);
  for (let i = 0; i < bytes.length; i += FRAME_BYTES) {
    for (let k = 0; k < 4; k++) {
      if (bytes[i + k] !== HEADER[k]) throw new Error(`unexpected frame header at byte ${i}`);
    }
  }
  return bytes.length / FRAME_BYTES;
}

export function silenceFrames(n) {
  const out = new Uint8Array(n * FRAME_BYTES);
  for (let i = 0; i < n; i++) out.set(SILENT_FRAME, i * FRAME_BYTES);
  return out;
}

// plan: segments from cues.planSession. clipBytes(id) -> Uint8Array.
// Returns the MP3 parts (for a Blob), the total length, and a timeline of when
// each line starts, for the on-screen cue text.
export function compose(plan, clipBytes) {
  const parts = [];
  const timeline = [];
  let frames = 0;
  for (const seg of plan) {
    if (seg.clip) {
      const bytes = clipBytes(seg.clip.id);
      timeline.push({ at: frames * FRAME_SEC, text: seg.clip.text, id: seg.clip.id });
      frames += frameCount(bytes);
      parts.push(bytes);
    } else {
      const n = Math.round(seg.silence / FRAME_SEC);
      frames += n;
      parts.push(silenceFrames(n));
    }
  }
  return { parts, timeline, seconds: frames * FRAME_SEC };
}
