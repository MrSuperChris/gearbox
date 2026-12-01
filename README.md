# Meanwhile (repo: gearbox) — mindfulness while you move

Guided attention practice for minds that bounce off sitting still: **walking,
dishes, stretching**. Each session (5 / 10 / 15 min) is a series of short spoken
invitations, in a recorded natural voice, each followed by about 30 seconds of
silence so you have time to actually do it. The app was called Gearbox until
2026-11-30; the repo, URL and storage key keep that name.

Mindfulness backlog idea #3 (`../mindfulness-app-ideas.md`). Vanilla HTML/CSS/JS
static PWA, no framework, `localStorage`, service worker for offline — the same
stack as Tachometer and I Ching. No camera, no network beyond loading its own files.

## How it works

- **Session shape** (from the Healthy Minds research, `docs/research-healthy-minds.md`):
  an opening line, then cues on the activity's main sensation (feet, hands in the
  water, the stretch), then cues that widen through hearing, sight, touch, smell and
  body (never the same sense twice running, alternating narrow and wide focus), a
  "your mind wandered, that's fine, come back" check-in at every 4th cue, one
  appreciation line, and a closing line. Planned in `js/cues.js`.
- **Voice**: every line is pre-recorded with edge-tts (`en-US-AvaNeural`, no account
  needed) into `audio/cues/`. `python audio/generate.py` re-records changed lines and
  rewrites `audio/cues/manifest.json`; the tests fail if a clip is missing or stale.
- **One continuous track**: `js/audio.js` joins the session's clips and generated
  silent MP3 frames into a single MP3 played by one `<audio>` element. So it keeps
  playing with the screen locked, with no timers (Chrome throttles those when locked).
- **Walking** counts steps with `DeviceMotion` (`js/steps.js`) while the screen is on,
  for the display and the log; cues no longer follow steps (Chris: pace doesn't matter).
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
node --test
```

- `test/cues.test.mjs` — the script and the planner: 30 s silences, session shape,
  no repeats, sense/scope alternation, and every line has a current recorded clip.
- `test/audio.test.mjs` — the joined MP3 is an unbroken frame stream of the planned
  length, with each line where the timeline says.
- `test/session.test.mjs` — the controller with a fake audio element: lines follow
  the track clock, the track ending or End logs once, steps are counted on walks.
- `test/steps.test.mjs`, `test/store.test.mjs` — step detector and the log.

`test/MUTATION-NOTES.md` records which deliberate breaks each test catches.

## Status

Live at https://mrsuperchris.github.io/gearbox/ (GitHub Pages from `main`).
`voice-test.html` is the standalone voice comparison Chris used to pick the voice.
