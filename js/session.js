// Session controller: plans a session (cues.js), joins its recorded clips and
// silences into one MP3 (audio.js), plays it in a single <audio> element, counts
// steps on walks, and writes the completion log.
//
// The audio track carries the whole session, so nothing here runs on timers:
// the on-screen cue and countdown follow the track's own clock (timeupdate), and
// the session completes when the track ends. That is what lets it keep going with
// the screen locked.
//
// Emits (CustomEvent detail):
//   'cue'      {text}              a new line has started playing
//   'step'     {count}             a step was detected (walking, screen on)
//   'tick'     {remainingMs}       countdown, as the track plays
//   'motion'   {state}             'active' once step readings arrive, 'denied' if refused
//   'complete' {minutes, steps}    session finished (natural or quit); already logged
//   'error'    {message}           the audio could not be loaded or played

import { StepDetector, magnitude } from './steps.js';
import { ACTIVITIES, clipsFor, planSession } from './cues.js';
import { compose, FRAME_SEC } from './audio.js';
import { logSession } from './store.js';

const BASE = 'audio/cues/';

// Browser defaults; tests pass their own.
const browserIO = {
  loadManifest: () => fetch(BASE + 'manifest.json').then((r) => r.json()),
  loadClip: (id) => fetch(`${BASE}${id}.mp3`)
    .then((r) => { if (!r.ok) throw new Error(`${id}: HTTP ${r.status}`); return r.arrayBuffer(); })
    .then((b) => new Uint8Array(b)),
  makeAudio: (parts) => new Audio(URL.createObjectURL(new Blob(parts, { type: 'audio/mpeg' }))),
  releaseAudio: (a) => { try { URL.revokeObjectURL(a.src); } catch (_) {} },
};

export class Session extends EventTarget {
  constructor(io = browserIO) {
    super();
    this.io = io;
    this.active = false;
    this._clips = new Map(); // id -> Promise<Uint8Array>
  }

  // Fetch the manifest and one activity's clips ahead of time (called when an
  // activity is picked), so Begin starts playing at once.
  prepare(activityKey) {
    this._manifest ??= this.io.loadManifest();
    const ids = clipsFor(activityKey).map((c) => c.id);
    for (const id of ids) {
      if (!this._clips.has(id)) {
        const p = this.io.loadClip(id);
        p.catch(() => this._clips.delete(id)); // let a later prepare retry
        this._clips.set(id, p);
      }
    }
    return Promise.all([this._manifest, ...ids.map((id) => this._clips.get(id))]);
  }

  // activityKey: 'walking' | 'dishes' | 'stretching'. durationMin may be fractional (tests).
  async start(activityKey, durationMin) {
    this.stop();
    if (!ACTIVITIES[activityKey]) throw new Error(`unknown activity: ${activityKey}`);
    const token = (this._token = {});
    this.activityKey = activityKey;
    this.steps = 0;
    this.active = true;

    let built;
    try {
      await this.prepare(activityKey);
      const manifest = await this._manifest;
      const bytes = new Map();
      for (const c of clipsFor(activityKey)) bytes.set(c.id, await this._clips.get(c.id));
      const plan = planSession(activityKey, durationMin * 60, (id) => manifest[id].frames * FRAME_SEC);
      built = compose(plan, (id) => bytes.get(id));
    } catch (e) {
      if (token === this._token) { this.active = false; this._emit('error', { message: String(e.message || e) }); }
      return;
    }
    if (token !== this._token) return; // stopped or restarted while loading

    this.timeline = built.timeline;
    this.durationMs = built.seconds * 1000;
    this._cueIndex = -1;
    const audio = (this.audio = this.io.makeAudio(built.parts));
    audio.addEventListener('timeupdate', (this._onTime = () => this._sync()));
    audio.addEventListener('ended', (this._onEnded = () => this._finish()));
    this._sync();
    if (activityKey === 'walking') this._startMotion();
    try {
      await audio.play();
    } catch (e) {
      if (token === this._token) this._emit('error', { message: `Could not start the audio: ${e.message || e}` });
    }
  }

  // Show the line that is playing and the time left, from the track's clock.
  _sync() {
    if (!this.audio) return;
    const t = this.audio.currentTime || 0;
    let i = this._cueIndex;
    while (i + 1 < this.timeline.length && this.timeline[i + 1].at <= t + 0.05) i++;
    if (i !== this._cueIndex && i >= 0) {
      this._cueIndex = i;
      this._emit('cue', { text: this.timeline[i].text });
    }
    this._emit('tick', { remainingMs: Math.max(0, this.durationMs - t * 1000) });
  }

  // ---- step counting (walking; DeviceMotion only arrives while the screen is on) ----
  _startMotion() {
    this.detector = new StepDetector();
    this._onMotion = (e) => {
      const a = e.accelerationIncludingGravity || e.acceleration;
      if (!a || a.x == null) return; // reading-less event (sensor blocked)
      if (!this._motionSeen) { this._motionSeen = true; this._emit('motion', { state: 'active' }); }
      const t = (typeof e.timeStamp === 'number' && e.timeStamp) || Date.now();
      if (this.detector.process(magnitude(a), t)) {
        this.steps += 1;
        this._emit('step', { count: this.steps });
      }
    };
    this._motionSeen = false;
    const start = () => window.addEventListener('devicemotion', this._onMotion, { passive: true });
    // iPadOS needs a gesture-driven permission call; start() runs from the tap on Begin.
    if (typeof DeviceMotionEvent !== 'undefined' &&
        typeof DeviceMotionEvent.requestPermission === 'function') {
      DeviceMotionEvent.requestPermission().then((res) => {
        if (res === 'granted') start();
        else this._emit('motion', { state: 'denied' });
      }).catch(() => this._emit('motion', { state: 'denied' }));
    } else if (typeof window !== 'undefined' && 'ondevicemotion' in window) {
      start();
    } else {
      this._emit('motion', { state: 'denied' });
    }
  }

  _finish() {
    if (!this.active) return;
    this._complete(this.durationMs);
  }

  // Quit early (user tapped End). Logs the time actually played.
  end() {
    if (!this.active) return;
    if (!this.audio) { this.stop(); this._emit('cancel', {}); return; } // still loading: nothing to log
    this._complete(this.audio ? (this.audio.currentTime || 0) * 1000 : 0);
  }

  _complete(elapsedMs) {
    const minutes = Math.max(1, Math.round(elapsedMs / 60000));
    const steps = this.activityKey === 'walking' ? this.steps : null;
    logSession({ activity: this.activityKey, minutes, steps });
    this._emit('complete', { minutes, steps });
    this.stop();
  }

  // Stop everything without logging.
  stop() {
    this.active = false;
    this._token = null;
    if (this._onMotion) { window.removeEventListener('devicemotion', this._onMotion); this._onMotion = null; }
    if (this.audio) {
      this.audio.removeEventListener('timeupdate', this._onTime);
      this.audio.removeEventListener('ended', this._onEnded);
      try { this.audio.pause(); } catch (_) {}
      this.io.releaseAudio(this.audio);
      this.audio = null;
    }
  }

  _emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
}
