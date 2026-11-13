// UI wiring. Views toggle by .active class (no router). The Session object does
// all the real work; this file only renders its events and reads the log.

import { ACTIVITIES } from './cues.js';
import { Session } from './session.js';
import { getLog, totals } from './store.js';

const $ = (sel) => document.querySelector(sel);
const session = new Session();

// Each activity gets a hue; the session screen takes that hue so colour encodes
// which practice is running (design rule: every visual property carries data).
const HUE = { walking: 150, dishes: 205, stretching: 275 };

let picked = null;
let durationMin = 10;

// ---- home: build activity cards ----
function buildHome() {
  const grid = $('#activity-grid');
  grid.innerHTML = '';
  for (const [key, act] of Object.entries(ACTIVITIES)) {
    const b = document.createElement('button');
    b.className = 'activity';
    b.dataset.key = key;
    b.style.setProperty('--hue', HUE[key] ?? 200);
    b.innerHTML = `<span class="a-name">${act.label}</span>` +
      `<span class="a-sync">${act.stepsPerCue ? 'step-synced cues' : 'timed cues'}</span>`;
    b.addEventListener('click', () => pick(key));
    grid.appendChild(b);
  }
}

function pick(key) {
  picked = key;
  // tint the shared home controls (Begin, active duration) with the picked hue
  $('#view-home').style.setProperty('--hue', HUE[key] ?? 200);
  document.querySelectorAll('.activity').forEach(el =>
    el.classList.toggle('active', el.dataset.key === key));
  const begin = $('#btn-begin');
  begin.disabled = false;
  begin.textContent = `Begin ${ACTIVITIES[key].label.toLowerCase()}`;
}

$('#duration-row').addEventListener('click', (e) => {
  const b = e.target.closest('.dur');
  if (!b) return;
  durationMin = Number(b.dataset.min);
  document.querySelectorAll('.dur').forEach(el => el.classList.toggle('active', el === b));
});

// ---- navigation ----
function show(view) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  $(`#view-${view}`).classList.add('active');
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.view === view));
  if (view === 'log') renderLog();
}
document.querySelectorAll('.tab').forEach(t =>
  t.addEventListener('click', () => show(t.dataset.view)));

// ---- begin a session ----
$('#btn-begin').addEventListener('click', () => {
  if (!picked) return;
  startSession(picked, durationMin);
});

function startSession(key, min) {
  const act = ACTIVITIES[key];
  // session screen setup
  $('#view-session').style.setProperty('--hue', HUE[key] ?? 200);
  $('#s-activity').textContent = act.label;
  $('#s-cue').textContent = '…';
  $('#s-note').textContent = '';
  const stepsEl = $('#s-steps');
  stepsEl.classList.toggle('hidden', key !== 'walking');
  $('#s-step-count').textContent = '0';
  setRemaining(min * 60 * 1000, min * 60 * 1000);
  show('session');

  session.start(key, min);
}

// ---- session event rendering ----
session.addEventListener('cue', (e) => { $('#s-cue').textContent = e.detail.text; });
session.addEventListener('step', (e) => { $('#s-step-count').textContent = e.detail.count; });
session.addEventListener('tick', (e) => setRemaining(e.detail.remainingMs, session.durationMs));

session.addEventListener('motion', (e) => {
  const st = e.detail.state;
  if (st === 'active') note('Step detection on. Cues follow your cadence.');
  else if (st === 'fallback') note('No step data — using timed cues. Keep the screen on, or cues stop.');
  else if (st === 'denied') note('Motion access refused — using timed cues. Keep the screen on, or cues stop.');
});
session.addEventListener('wakelock', (e) => {
  if (!e.detail.held) note('Keep the screen on — if it locks, the voice stops.');
});
session.addEventListener('complete', (e) => {
  const { minutes, steps } = e.detail;
  show('home');
  const stepTxt = steps != null ? `, ${steps} steps` : '';
  flash(`Logged: ${minutes} min${stepTxt}.`);
});

$('#btn-end').addEventListener('click', () => session.end());

// ---- helpers ----
let noteTimer = null;
function note(text) {
  // keep the most recent status; the wake-lock warning shouldn't clobber a fresh motion note instantly
  $('#s-note').textContent = text;
}
function setRemaining(remainingMs, totalMs) {
  const s = Math.ceil(remainingMs / 1000);
  $('#s-remaining').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const frac = totalMs ? 1 - remainingMs / totalMs : 0; // elapsed fraction
  $('#time-ring').style.setProperty('--elapsed', frac.toFixed(3));
}
function flash(text) {
  const begin = $('#btn-begin');
  const prev = begin.textContent;
  begin.textContent = text;
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => { begin.textContent = picked ? `Begin ${ACTIVITIES[picked].label.toLowerCase()}` : 'Pick an activity'; }, 4000);
}

function renderLog() {
  const el = $('#log-content');
  const t = totals();
  const log = getLog();
  if (log.length === 0) { el.innerHTML = '<p class="empty">No sessions yet.</p>'; return; }
  let html = '<div class="totals">';
  for (const [key, act] of Object.entries(ACTIVITIES)) {
    const d = t[key];
    if (!d) continue;
    const stepTxt = key === 'walking' ? `<span>${d.steps} steps</span>` : '';
    html += `<div class="tot" style="--hue:${HUE[key]}">` +
      `<b>${act.label}</b><span>${d.sessions}×</span><span>${d.minutes} min</span>${stepTxt}</div>`;
  }
  html += '</div><ul class="loglist">';
  for (const e of log.slice().reverse()) {
    const d = new Date(e.date);
    const when = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' +
      d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    const steps = e.steps != null ? ` · ${e.steps} steps` : '';
    html += `<li style="--hue:${HUE[e.activity]}"><span>${ACTIVITIES[e.activity]?.label || e.activity}</span>` +
      `<span>${when}</span><span>${e.minutes} min${steps}</span></li>`;
  }
  html += '</ul>';
  el.innerHTML = html;
}

// test hook — lets Playwright drive a session and read state
window.__gearbox = { session, getLog, totals, startSession };

buildHome();

// register service worker (offline); ignore failure on file://
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
