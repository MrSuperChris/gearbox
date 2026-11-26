// Tests for the cue content and the sense-aware shuffle (cues.js). Chris's
// walking review (2026-11-23) found the cues too repetitive and too focused on
// body/touch, light on hearing and sight. These tests pin the two guarantees the
// rework promises:
//   * every activity spreads across several senses (>=4 senses, >=4 cues each);
//   * the shuffle never puts two same-sense cues back to back, and never repeats
//     a cue while the list still has unheard ones (shuffle-bag) — checked across
//     a full 15-minute walking session at a typical cadence.
//
//   node --test                              run with the suite
//   node test/cues.test.mjs --mutation       prove the no-same-sense test has teeth
//
// The shuffle uses Math.random, so the sequence checks run many trials to make a
// latent bad arrangement overwhelmingly likely to surface.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACTIVITIES, SENSE, CueShuffler } from '../js/cues.js';

const ACT_KEYS = Object.keys(ACTIVITIES);
const VALID_SENSES = new Set(Object.values(SENSE));

// How many cues a 15-minute walking session speaks, at a typical cadence.
// Walking fires one cue every stepsPerCue steps; 1.8 steps/s (108 steps/min) is
// the cadence the session tests use. 15 min * 108 steps/min / 16 steps-per-cue.
const TYPICAL_STEPS_PER_SEC = 1.8;
const WALK_15MIN_CUES = Math.floor(
  (15 * 60 * TYPICAL_STEPS_PER_SEC) / ACTIVITIES.walking.stepsPerCue,
); // => 101

// Draw n cue objects from a fresh shuffler over `cues`.
function draw(cues, n) {
  const s = new CueShuffler(cues);
  const out = [];
  for (let i = 0; i < n; i++) out.push(s.nextCue());
  return out;
}

// Index of the first adjacent pair sharing a sense, or -1 if none.
function firstSenseClash(seq) {
  for (let i = 1; i < seq.length; i++) {
    if (seq[i].sense === seq[i - 1].sense) return i;
  }
  return -1;
}

// --- content shape ----------------------------------------------------------

test('each cue carries a known sense and non-empty, speakable text', () => {
  for (const key of ACT_KEYS) {
    for (const cue of ACTIVITIES[key].body) {
      assert.ok(VALID_SENSES.has(cue.sense), `${key}: unknown sense ${cue.sense}`);
      assert.equal(typeof cue.text, 'string');
      assert.ok(cue.text.trim().length > 0, `${key}: empty cue text`);
      // "short enough to speak in under ~6 s" — keep cues tight.
      assert.ok(cue.text.length <= 110, `${key}: cue too long to speak quickly: "${cue.text}"`);
    }
  }
});

test('every activity spreads across >=4 senses with >=4 cues each', () => {
  for (const key of ACT_KEYS) {
    const bySense = new Map();
    for (const cue of ACTIVITIES[key].body) {
      bySense.set(cue.sense, (bySense.get(cue.sense) || 0) + 1);
    }
    const sensesWith4 = [...bySense.entries()].filter(([, n]) => n >= 4);
    assert.ok(
      sensesWith4.length >= 4,
      `${key}: wants >=4 senses with >=4 cues; has ${JSON.stringify([...bySense])}`,
    );
    assert.ok(bySense.has(SENSE.HEAR), `${key}: no hearing cues`);
    assert.ok(bySense.has(SENSE.SEE), `${key}: no sight cues`);
  }
});

test('cue texts are unique within each activity', () => {
  for (const key of ACT_KEYS) {
    const texts = ACTIVITIES[key].body.map((c) => c.text);
    assert.equal(new Set(texts).size, texts.length, `${key}: duplicate cue text`);
  }
});

// --- the shuffle rules ------------------------------------------------------

test('no two consecutive cues share a sense — across a 15-min walking session', () => {
  for (let trial = 0; trial < 300; trial++) {
    const seq = draw(ACTIVITIES.walking.body, WALK_15MIN_CUES);
    const clash = firstSenseClash(seq);
    assert.equal(
      clash, -1,
      `trial ${trial}: cues ${clash - 1} and ${clash} share sense ${seq[clash]?.sense}`,
    );
  }
});

test('no two consecutive cues share a sense — every activity, across refills', () => {
  for (const key of ACT_KEYS) {
    const n = ACTIVITIES[key].body.length * 6; // several refills
    for (let trial = 0; trial < 150; trial++) {
      assert.equal(firstSenseClash(draw(ACTIVITIES[key].body, n)), -1,
        `${key} trial ${trial}: adjacent same-sense cues`);
    }
  }
});

test('no cue repeats while the list still has unheard cues (shuffle-bag)', () => {
  // Each refill deals the whole list once, so every window aligned to the list
  // length is a full permutation: no cue recurs until the bag is empty.
  for (const key of ACT_KEYS) {
    const list = ACTIVITIES[key].body;
    const N = list.length;
    const n = key === 'walking' ? WALK_15MIN_CUES : N * 6;
    for (let trial = 0; trial < 100; trial++) {
      const seq = draw(list, n).map((c) => c.text);
      for (let start = 0; start < seq.length; start += N) {
        const block = seq.slice(start, start + N);
        assert.equal(new Set(block).size, block.length,
          `${key} trial ${trial}: a cue repeated before the list was exhausted (block at ${start})`);
      }
    }
  }
});

// --- Mutation check: proof the no-same-sense test can fail -------------------
// A plain shuffle-bag that ignores sense (deal the list in random order, repeat)
// will, across a 15-min walking session, almost always land two same-sense cues
// back to back. We build exactly that naive dealer and show firstSenseClash
// catches it — so the real test above is not passing vacuously.
if (process.argv.includes('--mutation')) {
  function naiveDraw(cues, n) {
    let bag = [];
    const out = [];
    for (let i = 0; i < n; i++) {
      if (bag.length === 0) bag = shuffleCopy(cues);
      out.push(bag.pop());
    }
    return out;
  }
  function shuffleCopy(a) {
    const q = a.slice();
    for (let i = q.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [q[i], q[j]] = [q[j], q[i]];
    }
    return q;
  }
  let caught = 0;
  const TRIALS = 300;
  for (let t = 0; t < TRIALS; t++) {
    if (firstSenseClash(naiveDraw(ACTIVITIES.walking.body, WALK_15MIN_CUES)) !== -1) caught++;
  }
  if (caught === 0) {
    console.error('MUTATION CHECK INVALID: a sense-blind dealer never produced an adjacent clash');
    process.exit(1);
  }
  console.log(
    `MUTATION CAUGHT: a sense-blind shuffle clashed in ${caught}/${TRIALS} of 15-min walking ` +
    `sessions (the real shuffler clashes in 0). The no-same-sense test fails on that regression.`,
  );
}
