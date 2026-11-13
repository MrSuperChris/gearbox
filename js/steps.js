// Pure step detector for the walking session. Takes a stream of accelerometer
// magnitude samples (acceleration *including gravity*, m/s^2) and counts steps.
// No DOM, no DeviceMotion wiring here — that lives in session.js — so this can be
// unit-tested on synthetic traces in Node.
//
// Method: each sample is low-pass smoothed (removes sensor noise) and a slow
// baseline tracks the gravity offset + drift. The deviation (fast - slow)
// oscillates around zero as the body bobs with each step. A step is counted on
// the rising edge when the deviation crosses `threshold`, with hysteresis (it
// must fall back below threshold*hysteresis before another can arm) and a
// refractory interval (no two steps closer than minIntervalMs ~ a cadence ceiling).

export class StepDetector {
  constructor(opts = {}) {
    this.fastA = opts.fastA ?? 0.35;          // fast EMA: smooths sample noise
    this.slowA = opts.slowA ?? 0.02;          // slow EMA: gravity + drift baseline
    this.threshold = opts.threshold ?? 1.4;   // m/s^2 of deviation to call a peak
    this.hysteresis = opts.hysteresis ?? 0.5; // re-arm once dev < threshold*this
    this.minIntervalMs = opts.minIntervalMs ?? 270; // refractory: ~3.7 steps/s ceiling
    this.reset();
  }

  reset() {
    this.fast = null;
    this.slow = null;
    this.armed = false;
    this.lastStepT = -Infinity;
    this.count = 0;
  }

  // Feed one sample. m = acceleration magnitude incl. gravity; t = ms timestamp.
  // Returns true on the sample where a step is registered.
  process(m, t) {
    if (this.fast === null) { this.fast = m; this.slow = m; return false; }
    this.fast += this.fastA * (m - this.fast);
    this.slow += this.slowA * (m - this.slow);
    const dev = this.fast - this.slow;

    if (!this.armed && dev > this.threshold) {
      this.armed = true;
      if (t - this.lastStepT >= this.minIntervalMs) {
        this.count++;
        this.lastStepT = t;
        return true;
      }
    } else if (this.armed && dev < this.threshold * this.hysteresis) {
      this.armed = false;
    }
    return false;
  }
}

// Magnitude helper for a DeviceMotion reading.
export function magnitude(a) {
  if (!a) return 0;
  return Math.sqrt((a.x || 0) ** 2 + (a.y || 0) ** 2 + (a.z || 0) ** 2);
}
