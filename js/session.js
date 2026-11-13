// Session controller: speaks cues, drives the walking step-sync, holds a screen
// wake lock, runs the duration timer, and writes the completion log.
//
// Emits (CustomEvent detail):
//   'cue'      {text}                 a line is being spoken
//   'step'     {count}                a step was detected (walking only)
//   'tick'     {remainingMs}          ~1/s countdown
//   'motion'   {state}               'active' once real readings arrive, 'fallback'
//                                     if none arrive (timed cues), 'denied' if refused
//   'wakelock' {held}                 screen wake lock acquired / lost
//   'complete' {minutes, steps}       session finished (natural or quit); already logged
//
// The step detector itself is in steps.js (pure, unit-tested). This module only
// wires it to DeviceMotion and to cue timing.

import { StepDetector, magnitude } from './steps.js';
import { ACTIVITIES, CueShuffler } from './cues.js';
import { logSession } from './store.js';

const MOTION_FALLBACK_MS = 5000; // no step this long after start -> timed cues

export class Session extends EventTarget {
  constructor() {
    super();
    this.active = false;
  }

  // activityKey: 'walking' | 'dishes' | 'stretching'. durationMin may be fractional (tests).
  async start(activityKey, durationMin) {
    this.stop(true); // clear any prior session without logging
    const act = ACTIVITIES[activityKey];
    if (!act) throw new Error(`unknown activity: ${activityKey}`);
    this.activityKey = activityKey;
    this.act = act;
    this.durationMs = durationMin * 60 * 1000;
    this.startedAt = Date.now();
    this.active = true;
    this.steps = 0;
    this.nextCueStep = act.stepsPerCue || Infinity; // first step-synced cue
    this.shuffler = new CueShuffler(act.body);
    this.usingSteps = false;

    this._speak(act.open);
    this._acquireWakeLock();

    // duration timer + countdown
    this._end = setTimeout(() => this._finish(), this.durationMs);
    this._tick = setInterval(() => {
      const remainingMs = Math.max(0, this.durationMs - (Date.now() - this.startedAt));
      this._emit('tick', { remainingMs });
    }, 1000);

    if (activityKey === 'walking') {
      this._startMotion();
      // if no real motion arrives, fall back to timed cues
      this._fallback = setTimeout(() => {
        if (!this.usingSteps) {
          this._emit('motion', { state: 'fallback' });
          this._startTimedCues();
        }
      }, MOTION_FALLBACK_MS);
    } else {
      this._startTimedCues();
    }
  }

  _startTimedCues() {
    if (this._cueTimer) return; // already running (don't double up after fallback)
    const sec = this.act.secondsPerCue || 22;
    this._cueTimer = setInterval(() => this._speak(this.shuffler.next()), sec * 1000);
  }

  // ---- motion / step detection ----
  _startMotion() {
    this.detector = new StepDetector();
    this._onMotion = (e) => {
      const a = e.accelerationIncludingGravity || e.acceleration;
      if (!a || a.x == null) return; // reading-less event (sensor blocked)
      if (!this.usingSteps) {
        this.usingSteps = true;
        clearTimeout(this._fallback);
        this._emit('motion', { state: 'active' });
      }
      const t = (typeof e.timeStamp === 'number' && e.timeStamp) || Date.now();
      if (this.detector.process(magnitude(a), t)) {
        this.steps += 1;
        this._emit('step', { count: this.steps });
        if (this.steps >= this.nextCueStep) {
          this.nextCueStep += this.act.stepsPerCue;
          this._speak(this.shuffler.next());
        }
      }
    };
    const start = () => window.addEventListener('devicemotion', this._onMotion, { passive: true });
    // Chrome/Android: no prompt, readings just flow. iPadOS: needs a gesture-driven
    // permission call — start() runs from the user's tap on "Begin", so we can ask here.
    if (typeof DeviceMotionEvent !== 'undefined' &&
        typeof DeviceMotionEvent.requestPermission === 'function') {
      DeviceMotionEvent.requestPermission().then((res) => {
        if (res === 'granted') start();
        else this._emit('motion', { state: 'denied' }); // fallback timer will fire
      }).catch(() => this._emit('motion', { state: 'denied' }));
    } else if (typeof window !== 'undefined' && 'ondevicemotion' in window) {
      start();
    } else {
      this._emit('motion', { state: 'denied' });
    }
  }

  // ---- speech ----
  _speak(text) {
    this._emit('cue', { text });
    if (typeof speechSynthesis === 'undefined') return;
    try {
      speechSynthesis.cancel(); // never overlap cues
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.9;
      u.pitch = 1.0;
      speechSynthesis.speak(u);
    } catch (_) { /* speech unavailable; cue event already emitted for the UI */ }
  }

  // ---- wake lock ----
  async _acquireWakeLock() {
    if (typeof navigator === 'undefined' || !navigator.wakeLock) {
      this._emit('wakelock', { held: false });
      return;
    }
    try {
      this._wakeLock = await navigator.wakeLock.request('screen');
      this._emit('wakelock', { held: true });
      this._wakeLock.addEventListener('release', () => this._emit('wakelock', { held: false }));
      // re-acquire when the tab becomes visible again
      this._onVis = () => {
        if (document.visibilityState === 'visible' && this.active) this._acquireWakeLock();
      };
      document.addEventListener('visibilitychange', this._onVis);
    } catch (_) {
      this._emit('wakelock', { held: false });
    }
  }

  _finish() {
    if (!this.active) return;
    this._speak(this.act.close);
    this._complete();
  }

  // Quit early (user tapped End). Logs the elapsed time honestly.
  end() {
    if (!this.active) return;
    this._complete();
  }

  _complete() {
    const elapsedMs = Date.now() - this.startedAt;
    const minutes = Math.max(1, Math.round(elapsedMs / 60000));
    const steps = this.activityKey === 'walking' ? this.steps : null;
    logSession({ activity: this.activityKey, minutes, steps });
    this._emit('complete', { minutes, steps });
    this.stop(true);
  }

  // stop everything. quiet=true means don't emit (used on cleanup/restart).
  stop() {
    this.active = false;
    clearTimeout(this._end);
    clearTimeout(this._fallback);
    clearInterval(this._tick);
    clearInterval(this._cueTimer);
    this._cueTimer = null;
    if (this._onMotion) window.removeEventListener('devicemotion', this._onMotion);
    if (this._onVis) document.removeEventListener('visibilitychange', this._onVis);
    try { speechSynthesis.cancel(); } catch (_) {}
    if (this._wakeLock) { try { this._wakeLock.release(); } catch (_) {} this._wakeLock = null; }
  }

  _emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
}
