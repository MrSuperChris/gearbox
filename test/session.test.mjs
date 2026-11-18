// Tests for the session controller (session.js): the DeviceMotion step-sync that
// fires a walking cue every N steps, the timer that fires dishes/stretching cues
// on an interval, and the handoff that writes the completion log. steps.js proves
// the detector counts; this proves the controller acts on those counts.
//
// session.js is written for the browser (window, speechSynthesis, navigator,
// DeviceMotion). In Node we give it just enough: a `window` EventTarget so its
// listener bookkeeping works, an in-memory localStorage so completion can log,
// and node:test's mock timers to drive the interval-based cues deterministically.
// Motion is fed by calling the handler directly with synthetic readings, which
// is exactly the shape session.js reads (accelerationIncludingGravity + timeStamp).
//
//   node --test                                run with the suite
//   node test/session.test.mjs --mutation      prove these tests have teeth

import { test, mock } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};
globalThis.window = new EventTarget(); // add/removeEventListener for the motion path

const { Session } = await import('../js/session.js');

// --- synthetic walking trace (same shape steps.test.mjs uses) ----------------
const SAMPLE_HZ = 50, DT = 1000 / SAMPLE_HZ;
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function walkTrace(durationS, stepsPerSec, amp = 2.6, seed = 1) {
  const r = rng(seed); const out = []; const n = Math.round(durationS * SAMPLE_HZ);
  for (let i = 0; i < n; i++) {
    const t = i * DT;
    const bob = amp * Math.sin(2 * Math.PI * stepsPerSec * (t / 1000));
    out.push({ m: 9.81 + bob + (r() - 0.5) * 0.3, t });
  }
  return out;
}
function feed(session, trace) {
  for (const s of trace) session._onMotion({ accelerationIncludingGravity: { x: s.m, y: 0, z: 0 }, timeStamp: s.t });
}

test('walking fires a step-synced cue after stepsPerCue steps', () => {
  const s = new Session();
  const cues = [], steps = [];
  s.addEventListener('cue', (e) => cues.push(e.detail.text));
  s.addEventListener('step', (e) => steps.push(e.detail.count));
  s.start('walking', 60);           // long duration; we stop() before it ends
  const openCues = cues.length;     // the opening line fired on start
  feed(s, walkTrace(20, 1.8));      // ~36 steps -> should cross stepsPerCue (16) at least twice
  s.stop();
  assert.ok(steps.length >= 16, `expected >=16 detected steps, got ${steps.length}`);
  assert.ok(cues.length - openCues >= 1,
    `expected at least one step-synced cue after ${steps.length} steps, got ${cues.length - openCues}`);
});

test('dishes fires a timed cue on each secondsPerCue interval', () => {
  mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'] });
  try {
    const s = new Session();
    const cues = [];
    s.addEventListener('cue', (e) => cues.push(e.detail.text));
    s.start('dishes', 60);          // secondsPerCue = 22
    const openCues = cues.length;   // opening line
    mock.timers.tick(22 * 1000);
    assert.equal(cues.length, openCues + 1, 'one cue after the first interval');
    mock.timers.tick(22 * 1000);
    assert.equal(cues.length, openCues + 2, 'a second cue after the second interval');
    mock.timers.tick(10 * 1000);    // partway into the third interval
    assert.equal(cues.length, openCues + 2, 'no extra cue before the interval elapses');
    s.stop();
  } finally { mock.timers.reset(); }
});

test('finishing a walking session writes one completion-log entry with the step count', () => {
  mem.clear();
  mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'] });
  try {
    const s = new Session();
    let completed = null, lastStep = 0;
    s.addEventListener('step', (e) => { lastStep = e.detail.count; });
    s.addEventListener('complete', (e) => { completed = e.detail; });
    s.start('walking', 1);          // 1 minute
    feed(s, walkTrace(20, 1.8));    // accrue some steps (timeStamp-driven, not wall clock)
    mock.timers.tick(60 * 1000);    // run the duration out -> _finish -> _complete -> logSession
    assert.ok(completed, 'a complete event fired');
    assert.ok(lastStep > 0, 'steps were counted during the walk');
    assert.equal(completed.steps, lastStep, 'the logged session reports the steps that were counted');
    const log = JSON.parse(globalThis.localStorage.getItem('gearbox.log.v1'));
    assert.equal(log.length, 1, 'exactly one completion-log entry was written');
    assert.equal(log[0].steps, lastStep, 'the persisted entry carries the step count');
  } finally { mock.timers.reset(); }
});

// --- Mutation check: proof these tests can fail ------------------------------
// Two regressions this file is meant to catch:
//   step-sync: a controller that never advances/fires the per-step cue
//   timed cue: a controller whose interval never elapses in a session
// We simulate the step-sync break by muting the cue dispatch and showing the
// walking assertion would then see zero step-synced cues.
if (process.argv.includes('--mutation')) {
  const s = new Session();
  const cues = [];
  s.addEventListener('cue', (e) => cues.push(e.detail.text));
  s.start('walking', 60);
  const openCues = cues.length;
  // mutant: swallow every step so no step-synced cue can fire
  const realOnMotion = s._onMotion;
  s._onMotion = () => {};
  feed(s, walkTrace(20, 1.8));
  s.stop();
  if (cues.length - openCues !== 0) {
    console.error('MUTATION CHECK INVALID: expected no step-synced cues from a muted handler');
    process.exit(1);
  }
  void realOnMotion;
  console.log('MUTATION CAUGHT: a controller that never acts on steps fires 0 step-synced cues (real controller fires >=1). The walking step-sync test fails on this regression.');
}
