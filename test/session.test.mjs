// Tests for the session controller (session.js): it builds the session's audio
// track, shows each line when the track reaches it, counts steps on walks, and
// logs the session when the track ends or the user taps End.
//
// session.js is a browser module. The tests give it a fake audio element (a
// clock we move by hand plus timeupdate/ended events), real clip bytes from
// audio/cues/, a `window` EventTarget for DeviceMotion, and in-memory storage.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};
globalThis.window = new EventTarget();
globalThis.window.ondevicemotion = null; // so session.js sees DeviceMotion support

const { Session } = await import('../js/session.js');

const ROOT = new URL('../', import.meta.url);
class FakeAudio extends EventTarget {
  constructor(parts) { super(); this.parts = parts; this.currentTime = 0; this.paused = true; }
  async play() { this.paused = false; }
  pause() { this.paused = true; }
  at(t) { this.currentTime = t; this.dispatchEvent(new Event('timeupdate')); }
  end() { this.dispatchEvent(new Event('ended')); }
}
function io() {
  const made = [];
  return {
    made,
    loadManifest: async () => JSON.parse(readFileSync(new URL('audio/cues/manifest.json', ROOT), 'utf8')),
    loadClip: async (id) => new Uint8Array(readFileSync(new URL(`audio/cues/${id}.mp3`, ROOT))),
    makeAudio: (parts) => { const a = new FakeAudio(parts); made.push(a); return a; },
    releaseAudio: () => {},
  };
}

// synthetic walking trace (same shape steps.test.mjs uses)
function walkTrace(durationS, stepsPerSec) {
  let s = 1; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const out = [];
  for (let i = 0; i < durationS * 50; i++) {
    const t = i * 20;
    out.push({ m: 9.81 + 2.6 * Math.sin(2 * Math.PI * stepsPerSec * (t / 1000)) + (r() - 0.5) * 0.3, t });
  }
  return out;
}
const feed = (s, trace) => trace.forEach((x) =>
  s._onMotion({ accelerationIncludingGravity: { x: x.m, y: 0, z: 0 }, timeStamp: x.t }));

test('the opening line shows at once, and each next line when the track reaches it', async () => {
  const s = new Session(io());
  const cues = [];
  s.addEventListener('cue', (e) => cues.push(e.detail.text));
  await s.start('dishes', 5);
  const audio = s.audio;
  assert.equal(audio.paused, false, 'the track is playing');
  assert.equal(cues.length, 1, 'opening line shown');
  assert.equal(cues[0], s.timeline[0].text);

  audio.at(s.timeline[1].at - 1);   // still in the silence after the opening line
  assert.equal(cues.length, 1, 'no new line during the silence');
  audio.at(s.timeline[1].at + 0.1);
  assert.equal(cues.at(-1), s.timeline[1].text, 'second line shown when the track reaches it');
  audio.at(s.timeline[4].at + 0.1); // jumped ahead (e.g. screen was locked): show where we are now
  assert.equal(cues.at(-1), s.timeline[4].text);
  s.stop();
});

test('the countdown follows the track clock', async () => {
  const s = new Session(io());
  let left = null;
  s.addEventListener('tick', (e) => { left = e.detail.remainingMs; });
  await s.start('stretching', 5);
  assert.ok(Math.abs(s.durationMs - 300000) < 50, `track is ${s.durationMs} ms`);
  s.audio.at(60);
  assert.ok(Math.abs(left - 240000) < 50, `remaining ${left}`);
  s.stop();
});

test('the track ending logs the full session once', async () => {
  mem.clear();
  const s = new Session(io());
  let done = null;
  s.addEventListener('complete', (e) => { done = e.detail; });
  await s.start('dishes', 10);
  const audio = s.audio;
  audio.at(600);
  audio.end();
  assert.deepEqual(done, { minutes: 10, steps: null });
  audio.end(); // a stray second event must not log again
  const log = JSON.parse(localStorage.getItem('gearbox.log.v1'));
  assert.equal(log.length, 1);
  assert.equal(log[0].activity, 'dishes');
});

test('End partway logs the time actually played, and stops the track', async () => {
  mem.clear();
  const s = new Session(io());
  let done = null;
  s.addEventListener('complete', (e) => { done = e.detail; });
  await s.start('stretching', 15);
  const audio = s.audio;
  audio.at(4 * 60 + 10);
  s.end();
  assert.equal(done.minutes, 4);
  assert.equal(audio.paused, true, 'track paused');
});

test('a walk counts steps, logs them, and steps never trigger a line', async () => {
  mem.clear();
  const s = new Session(io());
  let cues = 0, steps = 0, done = null;
  s.addEventListener('cue', () => cues++);
  s.addEventListener('step', (e) => { steps = e.detail.count; });
  s.addEventListener('complete', (e) => { done = e.detail; });
  await s.start('walking', 5);
  const before = cues;
  feed(s, walkTrace(20, 1.8)); // ~36 steps
  assert.ok(steps >= 16, `counted ${steps} steps`);
  assert.equal(cues, before, 'lines follow the track, not the steps');
  s.audio.at(300);
  s.audio.end();
  assert.equal(done.steps, steps);
  assert.equal(JSON.parse(localStorage.getItem('gearbox.log.v1'))[0].steps, steps);
});

test('End while the audio is still loading logs nothing', async () => {
  mem.clear();
  const slow = io();
  const real = slow.loadClip;
  let release;
  const gate = new Promise((r) => { release = r; });
  slow.loadClip = async (id) => { await gate; return real(id); };
  const s = new Session(slow);
  let cancelled = false;
  s.addEventListener('cancel', () => { cancelled = true; });
  const p = s.start('walking', 5);
  s.end();
  release();
  await p;
  assert.ok(cancelled);
  assert.equal(slow.made.length, 0, 'no track was started after End');
  assert.equal(localStorage.getItem('gearbox.log.v1'), null);
});
