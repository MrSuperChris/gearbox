# Mutation check — do the self-tests actually have teeth?

Gearbox's only verification is `node --test`. A suite that passes is worthless if
it would *also* pass on broken code. This note records a mutation check run on
2026-11-18: each of the three behaviours the app leans on was deliberately broken,
one at a time, to see whether a test caught it. Where nothing did, the smallest
test that catches it was added. **Every deliberate break was reverted** — the app
source (`js/`, `index.html`, `style.css`, `sw.js`, …) is byte-identical to `main`;
only files under `test/` changed.

## Result

| # | Area | Deliberate break (source) | Caught before? | Test that fails on it |
|---|------|---------------------------|----------------|-----------------------|
| 1 | Step detection | `steps.js` threshold `?? 1.4` → `?? 0` (counts noise as steps) | **yes** | `standing still registers no steps`; `phone-in-hand jitter is not misread as a walk` |
| 2 | Step detection (refractory) | `steps.js` `if (t - lastStepT >= minIntervalMs)` → `if (true)` (no cadence ceiling) | **no** → added | `a burst faster than the refractory ceiling is collapsed to one step` (new) |
| 3 | DeviceMotion step-sync | `session.js` `if (this.steps >= this.nextCueStep)` → `if (false)` (walking cue never fires) | **no** → added | `walking fires a step-synced cue after stepsPerCue steps` (new) |
| 4 | Cue scheduling (timed) | `session.js` `setInterval(…, sec * 1000)` → `sec * 100000` (dishes/stretching cue never fires) | **no** → added | `dishes fires a timed cue on each secondsPerCue interval` (new) |
| 5 | Completion-log write | `store.js` drop the `all.push(…)` (session never persisted) | **no** → added | `logSession persists a completed session and reads back` + 4 others, incl. `finishing a walking session writes one completion-log entry` (new) |

Break 1 was already caught by the original suite — the threshold tests have teeth.
Breaks 2–5 passed every pre-existing test, i.e. they were the fixtures-pass-forever
failure: the only tested unit was the pure `StepDetector`, so the step-sync wiring,
the cue timer and the log write had no test at all, and even the refractory *claim*
inside `StepDetector` was untested (see below). All four now fail on their break.

## Why the old refractory test couldn't see break 2

The original `refractory interval caps the cadence` feeds a 6 steps/s `walkTrace`
and asserts `<= 40` steps over 10s. But at 6 Hz the fast EMA smoothing already
attenuates the signal below that cap — with the refractory guard *removed* the same
trace still counts ~1 step, so the test passes either way. It was testing EMA
attenuation, not the refractory. The new `burstTrace` test feeds clean threshold
crossings ~160 ms apart (faster than the 270 ms ceiling) directly, where the real
detector collapses the burst to one step and the un-refractored detector counts
three. The original test is left in place (it still guards the attenuation path);
the new one guards the refractory itself.

## What each added test guards

- **`test/steps.test.mjs` → `a burst faster than the refractory ceiling …`** — the
  270 ms `minIntervalMs` refractory in `StepDetector.process`. Deterministic edge
  trace, no RNG.
- **`test/session.test.mjs` → `walking fires a step-synced cue …`** — the step-sync
  in `Session`: that a walking cue is spoken every `stepsPerCue` detected steps.
  Drives the real `_onMotion` handler with a synthetic accelerometer trace.
- **`test/session.test.mjs` → `dishes fires a timed cue …`** — the interval timer
  that paces dishes/stretching cues at `secondsPerCue`. Uses `node:test` mock timers.
- **`test/session.test.mjs` → `finishing a walking session writes one completion-log
  entry …`** — the `Session._complete` → `logSession` handoff: that a finished walk
  persists exactly one entry carrying the step count.
- **`test/store.test.mjs`** (4 tests) — the completion-log itself: append-not-clobber,
  null-steps normalisation, and per-activity totals. In-memory `localStorage` shim.

## How session.js / store.js are tested in Node

They are browser modules (`window`, `speechSynthesis`, `navigator`, DeviceMotion,
`localStorage`). The tests install only what each path reads: a `window` EventTarget
and an in-memory `localStorage`, and they feed motion by calling the handler directly
with the exact reading shape session.js consumes
(`{ accelerationIncludingGravity, timeStamp }`). No app code was changed or refactored
to make it testable.

## Reproduce

```
node --test                              # 13/13 on the unmutated branch
node test/steps.test.mjs   --mutation    # standing-still / refractory teeth
node test/store.test.mjs   --mutation    # log-write teeth
node test/session.test.mjs --mutation    # step-sync teeth
```

To re-verify a row: apply its break to the named source file, run `node --test`,
watch the named test fail, then `git checkout -- <file>`.

---

# 2026-11-30 — recorded voice, session shape, one continuous track

The cue engine was rebuilt (Chris's feedback: natural recorded voice, ~30 s silence
after each line, Healthy Minds session shape). Rows 3 and 4 above no longer apply:
cues no longer follow steps or a `setInterval`; they are baked into one audio track.
`session.test.mjs` and `cues.test.mjs` were rewritten and `audio.test.mjs` added.

Each break below was applied to the source alone, `node --test` run, then reverted
(`git checkout -- <file>`); 27/27 pass afterwards.

| Deliberate break | Caught by |
|---|---|
| `SILENCE_SEC` 30 → 3 | `a session fills the chosen length, with at least 30 s of silence…` (the test pins 30 as a literal, not the code's constant) + 3 others |
| `orderWiden` ignores sense/scope (`pool = left`) | `widen cues never share a sense … alternate narrow/wide` |
| check-in slot off by one | `session shape: …` |
| appreciation line dropped | `session shape: …` + 4 others |
| widen before anchor | `session shape: …` |
| silence frames half length | `a composed 10-minute walk is one unbroken stream…`, countdown, log |
| `frameCount` skips the header check | `frameCount rejects a clip in another format` |
| on-screen line never advances | `the opening line shows at once, and each next line…` |
| End during loading logs anyway | `End while the audio is still loading logs nothing` |
| steps trigger lines again | `a walk counts steps, logs them, and steps never trigger a line` |
| a line edited without re-recording | `every line has a recorded clip … its text is current` |
| `_finish` double-log guard removed | **not caught, and can't be**: `stop()` already detaches the `ended` listener, so a second log is impossible either way. The test `the track ending logs the full session once` still guards the behaviour. |

Not testable in Node: that Chromium decodes the joined stream and keeps playing it
with the screen locked. The decode is checked with Playwright; the locked-screen
behaviour rests on Chris's Pixel test of plain `<audio>` (voice-test, 2026-11-30).
