// localStorage persistence. Everything lives on-device; no network.

const KEY_LOG = 'gearbox.log.v1'; // [{activity, date, minutes, steps}]

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch (_) { return fallback; }
}
function save(key, val) { localStorage.setItem(key, JSON.stringify(val)); }

// Record a completed session. steps is null for non-walking activities.
export function logSession({ activity, minutes, steps }) {
  const all = load(KEY_LOG, []);
  all.push({ activity, minutes, steps: steps ?? null, date: new Date().toISOString() });
  save(KEY_LOG, all);
  return all;
}

export function getLog() {
  return load(KEY_LOG, []);
}

// Totals per activity: { walking: {sessions, minutes, steps}, ... }
export function totals() {
  const out = {};
  for (const e of getLog()) {
    const t = out[e.activity] ?? (out[e.activity] = { sessions: 0, minutes: 0, steps: 0 });
    t.sessions += 1;
    t.minutes += e.minutes;
    t.steps += e.steps || 0;
  }
  return out;
}
