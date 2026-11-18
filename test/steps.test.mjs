// Unit tests for the step detector on synthetic accelerometer traces.
//   node --test              run the suite
//   node test/steps.test.mjs --mutation   run the mutation check (proves the
//                            standing-still assertion has teeth: a deliberately
//                            broken detector must be CAUGHT, i.e. miscount)
//
// Traces are magnitude streams at SAMPLE_HZ sampling, gravity (~9.8) included.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StepDetector } from '../js/steps.js';

const SAMPLE_HZ = 50;
const DT = 1000 / SAMPLE_HZ;

// Deterministic PRNG so the traces (and so the test) are reproducible.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296; // [0,1)
  };
}

// Steady walk: one acceleration peak per step at `stepsPerSec`, amplitude ~2.6
// m/s^2, plus a little sensor noise. durationS seconds -> ~stepsPerSec*durationS steps.
function walkTrace(durationS, stepsPerSec, amp = 2.6, seed = 1) {
  const r = rng(seed);
  const out = [];
  const n = Math.round(durationS * SAMPLE_HZ);
  for (let i = 0; i < n; i++) {
    const t = i * DT;
    const bob = amp * Math.sin(2 * Math.PI * stepsPerSec * (t / 1000));
    const noise = (r() - 0.5) * 0.3;
    out.push({ m: 9.81 + bob + noise, t });
  }
  return out;
}

// Standing still: gravity plus tiny noise, no periodic signal. Expect 0 steps.
function stillTrace(durationS, seed = 2) {
  const r = rng(seed);
  const out = [];
  const n = Math.round(durationS * SAMPLE_HZ);
  for (let i = 0; i < n; i++) out.push({ m: 9.81 + (r() - 0.5) * 0.1, t: i * DT });
  return out;
}

// Phone-in-hand jitter: moderate non-periodic noise (fidgeting, arm sway) but no
// walking rhythm. A good detector should not read this as a walk.
function jitterTrace(durationS, amp = 1.1, seed = 3) {
  const r = rng(seed);
  const out = [];
  const n = Math.round(durationS * SAMPLE_HZ);
  let w = 0;
  for (let i = 0; i < n; i++) {
    // random walk-ish jitter, mean-reverting, non-periodic
    w = w * 0.8 + (r() - 0.5) * amp;
    out.push({ m: 9.81 + w, t: i * DT });
  }
  return out;
}

function count(trace, opts) {
  const d = new StepDetector(opts);
  for (const s of trace) d.process(s.m, s.t);
  return d.count;
}

test('steady walk ~1.8 steps/s is counted within tolerance', () => {
  const trace = walkTrace(10, 1.8);         // expect ~18 steps
  const n = count(trace);
  assert.ok(n >= 16 && n <= 20, `expected 16..20 steps, got ${n}`);
});

test('faster walk ~2.4 steps/s tracks cadence', () => {
  const trace = walkTrace(10, 2.4);         // expect ~24 steps
  const n = count(trace);
  assert.ok(n >= 21 && n <= 27, `expected 21..27 steps, got ${n}`);
});

test('standing still registers no steps', () => {
  const n = count(stillTrace(15));
  assert.equal(n, 0, `expected 0 steps while still, got ${n}`);
});

test('phone-in-hand jitter is not misread as a walk', () => {
  const n = count(jitterTrace(15));
  assert.ok(n <= 3, `expected <=3 spurious steps from jitter, got ${n}`);
});

test('refractory interval caps the cadence', () => {
  // A 6 steps/s signal is faster than any real walk; the 270ms refractory
  // should cap counts well below the raw 60 over 10s.
  const trace = walkTrace(10, 6.0);
  const n = count(trace);
  assert.ok(n <= 40, `refractory should cap fast signal, got ${n}`);
});

// A burst of sharp accelerations spaced ~160ms apart — faster than the 270ms
// refractory ceiling — must collapse to a single step. The walkTrace-based test
// above cannot see a disabled refractory: at 6 steps/s the EMA smoothing already
// attenuates the signal below its cap, so it passes either way. This edge trace
// feeds clean threshold crossings directly, so removing the refractory guard
// turns the one real step into three. (Deterministic; no RNG.)
function burstTrace() {
  const out = [];
  let t = 0;
  const push = (m, n) => { for (let i = 0; i < n; i++) { out.push({ m, t }); t += DT; } };
  push(9.81, 40);                 // settle the baseline
  for (let k = 0; k < 3; k++) { push(13.0, 2); push(9.81, 3); } // three ~160ms-apart spikes
  push(9.81, 10);
  return out;
}

test('a burst faster than the refractory ceiling is collapsed to one step', () => {
  const n = count(burstTrace());
  assert.ok(n <= 1, `270ms refractory should collapse a 160ms-spacing burst to <=1 step, got ${n}`);
});

// --- Mutation check: proof the tests can fail ---------------------------------
// Run explicitly with `--mutation`. A detector with threshold 0 counts noise as
// steps, so the standing-still trace that the real detector reads as 0 must now
// miscount. If the mutant were NOT caught, the standing-still test would be a
// fixture that passes forever — this asserts the opposite.
if (process.argv.includes('--mutation')) {
  const broken = count(stillTrace(15), { threshold: 0, minIntervalMs: 0 });
  if (broken === 0) {
    console.error(`MUTATION NOT CAUGHT: broken detector still read 0 steps — test lacks teeth`);
    process.exit(1);
  }
  console.log(`MUTATION CAUGHT: threshold=0 detector read ${broken} steps on the still trace (real detector reads 0). The standing-still test would fail on this regression.`);
}
