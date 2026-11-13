# Gearbox — moving meditation with spoken body cues

Guided "in-gear" sessions for minds that bounce off sitting still: **walking,
dishes, stretching**. Each is a timed session (5 / 10 / 15 min) of spoken cues
(`speechSynthesis`) that keep redirecting attention to concrete sensations of
that activity — the metaphor the whole backlog is built on: you don't quiet the
engine by idling it, you quiet it by giving it a load.

Mindfulness backlog idea #3 (`../mindfulness-app-ideas.md`). Vanilla HTML/CSS/JS
static PWA, no framework, `localStorage`, service worker for offline — the same
stack as Tachometer and I Ching. No camera, no network.

## How it works

- **Walking** uses `DeviceMotion` step detection (`js/steps.js`): cues fire every
  N steps, matched to your cadence, with a live step count. If no motion data
  arrives within 5 s (sensor blocked/refused, or desktop), it falls back to
  time-based cues.
- **Dishes / stretching** are time-based: a cue every ~22–26 s.
- Cues are a scripted list per activity, shuffled with no immediate repeat
  (`js/cues.js`) — not a model, because this is an offline static page using the
  browser's built-in voice.
- A **screen wake lock** is requested for the session (refusal tolerated). If the
  screen locks, the browser stops speaking — the session screen says so.
- **Completion log** per activity (date, minutes, steps) in `localStorage`.

Design rule (Chris's standing preference): every visual property encodes data.
Hue = which activity; the ring's sweep = fraction of the session elapsed; the big
number = live step count. No decoration.

## Run locally

```
npx -y http-server . -p 3012 -c-1
```

Then open `http://localhost:3012`. (Port 3012 is this app's slot in
`../.claude/launch.json`.)

## Tests

```
node --test                       # step detector on synthetic traces
node test/steps.test.mjs --mutation   # proof the tests have teeth
```

`test/steps.test.mjs` runs the step detector against synthetic accelerometer
traces (steady walk, faster walk, standing still, phone-in-hand jitter, and a
too-fast signal that the refractory interval must cap). The `--mutation` check
breaks the detector on purpose (threshold 0) and asserts the standing-still
trace is then miscounted — so the passing tests aren't fixtures that pass forever.

Browser flow (session starts, cues fire on steps, the log records it) is verified
with Playwright at phone width, with `speechSynthesis` and `DeviceMotion` stubbed.

## Status

Not deployed. Local PWA on a `claude/*` branch; whether it gets a GitHub repo and
GitHub Pages is Chris's call after he tries it on the Pixel.
