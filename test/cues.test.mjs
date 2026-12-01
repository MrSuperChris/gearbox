// Tests for the cue script and the session planner (cues.js), and for the
// recorded clips that back every line (audio/cues/).
//
// What these pin (Chris, 2026-11-30):
//   * ~30 s of silence after every line ("way to rapid ... more nudges");
//   * the session shape: open, anchor cues first, then widen through the senses,
//     a check-in at every 4th cue, one appreciation line, then close;
//   * widen cues never put the same sense twice in a row, and alternate narrow
//     and wide focus;
//   * no line repeats within a session, and the session fills the chosen length;
//   * every line has a recorded clip whose text matches (no stale audio).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { ACTIVITIES, SENSE, CHECKIN_EVERY, allClips, clipsFor, planSession, orderWiden } from '../js/cues.js';
import { FRAME_SEC, frameCount } from '../js/audio.js';

const ROOT = new URL('../', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('audio/cues/manifest.json', ROOT), 'utf8'));
const dur = (id) => manifest[id].frames * FRAME_SEC;
const KEYS = Object.keys(ACTIVITIES);
const LENGTHS = [5, 10, 15];
const CHRIS_SILENCE = 30; // Chris chose "About 30 seconds" (2026-11-30); not read from the code on purpose

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// The clips of a plan in order, and the silence after each.
function walk(plan) {
  const out = [];
  plan.forEach((seg, i) => { if (seg.clip) out.push({ clip: seg.clip, after: plan[i + 1]?.silence ?? 0 }); });
  return out;
}
const total = (plan) => plan.reduce((s, seg) => s + (seg.clip ? dur(seg.clip.id) : seg.silence), 0);

// ---- the script ------------------------------------------------------------

test('every line is short enough to say in about 6 seconds, and unique', () => {
  for (const key of KEYS) {
    const texts = clipsFor(key).map((c) => c.text);
    for (const t of texts) assert.ok(t.length <= 100, `${key}: too long to say quickly: "${t}"`);
    assert.equal(new Set(texts).size, texts.length, `${key}: duplicate line`);
  }
});

test('widen cues cover at least 4 senses, including hearing and sight, with both scopes', () => {
  const valid = new Set(Object.values(SENSE));
  for (const key of KEYS) {
    const widen = ACTIVITIES[key].widen;
    for (const c of widen) {
      assert.ok(valid.has(c.sense), `${key}: unknown sense ${c.sense}`);
      assert.ok(c.scope === 'narrow' || c.scope === 'wide', `${key}: bad scope ${c.scope}`);
    }
    const senses = new Set(widen.map((c) => c.sense));
    assert.ok(senses.size >= 4, `${key}: only ${senses.size} senses`);
    assert.ok(senses.has(SENSE.HEAR) && senses.has(SENSE.SEE), `${key}: needs hearing and sight`);
  }
});

test('every line has a recorded clip in the expected format, and its text is current', () => {
  const ids = new Set();
  for (const c of allClips()) {
    ids.add(c.id);
    const m = manifest[c.id];
    assert.ok(m, `${c.id}: not recorded (run python audio/generate.py)`);
    assert.equal(m.text, c.text, `${c.id}: clip is stale; the line changed (run python audio/generate.py)`);
    const file = new URL(`audio/cues/${c.id}.mp3`, ROOT);
    assert.ok(existsSync(file), `${c.id}.mp3 missing`);
    assert.equal(frameCount(readFileSync(file)), m.frames, `${c.id}: manifest frame count is wrong`);
  }
  assert.deepEqual(Object.keys(manifest).filter((id) => !ids.has(id)), [], 'manifest lists lines that no longer exist');
});

// ---- the planner -----------------------------------------------------------

test('a session fills the chosen length, with at least 30 s of silence after every line but the last', () => {
  for (const key of KEYS) for (const min of LENGTHS) for (let s = 1; s <= 40; s++) {
    const plan = planSession(key, min * 60, dur, rng(s));
    assert.ok(Math.abs(total(plan) - min * 60) < 0.01, `${key} ${min}min: total ${total(plan)}`);
    const seq = walk(plan);
    seq.slice(0, -1).forEach(({ clip, after }) =>
      assert.ok(after >= CHRIS_SILENCE, `${key} ${min}min: only ${after}s after ${clip.id}`));
    assert.equal(seq.at(-1).after, 0, 'nothing after the closing line');
    // and the leftover is less than one more cue, so silences stay ~30 s
    const longest = Math.max(...seq.map((x) => x.after));
    assert.ok(longest < 2 * CHRIS_SILENCE + 8, `${key} ${min}min: a ${longest}s silence`);
  }
});

test('session shape: open, anchors before widen, check-in every 4th cue, appreciate, close', () => {
  for (const key of KEYS) for (const min of LENGTHS) for (let s = 1; s <= 40; s++) {
    const phases = walk(planSession(key, min * 60, dur, rng(s))).map((x) => x.clip.phase);
    assert.equal(phases[0], 'open');
    assert.deepEqual(phases.slice(-2), ['appreciate', 'close']);
    const middle = phases.slice(1, -2);
    assert.ok(middle.length >= 3, `${key} ${min}min: only ${middle.length} cues`);
    middle.forEach((p, i) => {
      const checkSlot = (i + 1) % CHECKIN_EVERY === 0;
      assert.equal(p === 'checkin', checkSlot, `${key} ${min}min: cue ${i} is ${p}`);
    });
    const regular = middle.filter((p) => p !== 'checkin');
    const firstWiden = regular.indexOf('widen');
    assert.ok(regular.slice(0, 2).every((p) => p === 'anchor'), `${key} ${min}min: starts ${regular.slice(0, 2)}`);
    if (firstWiden >= 0) assert.ok(regular.slice(firstWiden).every((p) => p === 'widen'),
      `${key} ${min}min: an anchor cue after widening began`);
  }
});

test('no line repeats within a session, even at 15 minutes', () => {
  for (const key of KEYS) for (let s = 1; s <= 100; s++) {
    const ids = walk(planSession(key, 15 * 60, dur, rng(s))).map((x) => x.clip.id);
    assert.equal(new Set(ids).size, ids.length, `${key} seed ${s}: a line repeated`);
  }
});

test('widen cues never share a sense with the one before, and alternate narrow/wide', () => {
  for (const key of KEYS) for (let s = 1; s <= 300; s++) {
    const seq = walk(planSession(key, 15 * 60, dur, rng(s)))
      .map((x) => x.clip).filter((c) => c.phase === 'widen');
    for (let i = 1; i < seq.length; i++) {
      assert.notEqual(seq[i].sense, seq[i - 1].sense, `${key} seed ${s}: ${seq[i - 1].id} then ${seq[i].id}`);
      assert.notEqual(seq[i].scope, seq[i - 1].scope, `${key} seed ${s}: two ${seq[i].scope} cues in a row`);
    }
  }
});

test('orderWiden keeps every cue exactly once', () => {
  for (const key of KEYS) {
    const all = ACTIVITIES[key].widen;
    const ids = orderWiden(clipsFor(key).filter((c) => c.phase === 'widen'), rng(7)).map((c) => c.text);
    assert.deepEqual(ids.slice().sort(), all.map((c) => c.text).sort());
  }
});
