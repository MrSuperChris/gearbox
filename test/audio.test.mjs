// Tests for joining a session into one MP3 (audio.js). The browser decodes the
// result; these check the byte-level promises that decoding depends on: the
// stream is unbroken 144-byte frames all the way through, silences are the
// right length, and the on-screen timeline points at where each line starts.
// (A real decode in Chromium is part of the Playwright check, not this file.)

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compose, frameCount, silenceFrames, FRAME_BYTES, FRAME_SEC } from '../js/audio.js';
import { planSession } from '../js/cues.js';

const ROOT = new URL('../', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('audio/cues/manifest.json', ROOT), 'utf8'));
const clip = (id) => new Uint8Array(readFileSync(new URL(`audio/cues/${id}.mp3`, ROOT)));
const dur = (id) => manifest[id].frames * FRAME_SEC;

function join(parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

test('silence is whole frames with a valid header and an empty body', () => {
  const s = silenceFrames(3);
  assert.equal(s.length, 3 * FRAME_BYTES);
  assert.equal(frameCount(s), 3);
  for (let i = 0; i < 3; i++) {
    const body = s.subarray(i * FRAME_BYTES + 4, (i + 1) * FRAME_BYTES);
    assert.ok(body.every((b) => b === 0), `frame ${i} body not empty`);
  }
});

test('frameCount rejects a clip in another format', () => {
  const bad = clip('walking/open').slice();
  bad[FRAME_BYTES * 5 + 2] = 0x94; // a different bitrate in frame 5's header
  assert.throws(() => frameCount(bad), /unexpected frame header/);
  assert.throws(() => frameCount(bad.subarray(0, 100)), /whole/);
});

test('a composed 10-minute walk is one unbroken stream of the planned length', () => {
  const plan = planSession('walking', 600, dur, () => 0.5);
  const { parts, timeline, seconds } = compose(plan, clip);
  const bytes = join(parts);
  const frames = frameCount(bytes); // throws on any break in the frame chain
  assert.equal(frames * FRAME_SEC, seconds);
  assert.ok(Math.abs(seconds - 600) < 0.05, `length ${seconds}s`);

  // each timeline entry points at the first frame of that clip in the stream
  const clips = plan.filter((s) => s.clip);
  assert.equal(timeline.length, clips.length);
  timeline.forEach((t, i) => {
    const off = Math.round(t.at / FRAME_SEC) * FRAME_BYTES;
    const want = clip(clips[i].clip.id);
    assert.deepEqual(bytes.subarray(off, off + want.length), want, `timeline ${i} (${t.id}) is misplaced`);
  });

  // and the gap after the first line is ~30 s of silent frames
  const gapStart = timeline[0].at + dur(timeline[0].id);
  assert.ok(Math.abs(timeline[1].at - gapStart - 30) < FRAME_SEC, 'gap after the opening line is not 30 s');
});
