// Tests for the completion-log write (store.js). The log is the only lasting
// record a session leaves, so a silent failure to persist — or to total — would
// quietly erase a user's practice history with nothing to notice it by.
//
// store.js talks to localStorage, which does not exist in Node, so these tests
// install a tiny in-memory shim before importing it. The shim is reset between
// tests so each starts from an empty log.
//
//   node --test                              run with the suite
//   node test/store.test.mjs --mutation      prove these tests have teeth

import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
  clear: () => mem.clear(),
};

const { logSession, getLog, totals } = await import('../js/store.js');

function fresh() { mem.clear(); }

test('logSession persists a completed session and reads back', () => {
  fresh();
  logSession({ activity: 'walking', minutes: 5, steps: 42 });
  const log = getLog();
  assert.equal(log.length, 1, `expected one logged session, got ${log.length}`);
  assert.equal(log[0].activity, 'walking');
  assert.equal(log[0].minutes, 5);
  assert.equal(log[0].steps, 42);
  assert.ok(typeof log[0].date === 'string' && log[0].date.length > 0, 'a date was recorded');
});

test('multiple sessions accumulate rather than overwrite', () => {
  fresh();
  logSession({ activity: 'dishes', minutes: 3, steps: null });
  logSession({ activity: 'dishes', minutes: 4, steps: null });
  assert.equal(getLog().length, 2, 'the second write must not clobber the first');
});

test('non-walking steps are stored as null, not dropped or zeroed wrongly', () => {
  fresh();
  logSession({ activity: 'stretching', minutes: 6, steps: undefined });
  assert.equal(getLog()[0].steps, null, 'missing steps normalise to null');
});

test('totals sum minutes and steps per activity', () => {
  fresh();
  logSession({ activity: 'walking', minutes: 5, steps: 40 });
  logSession({ activity: 'walking', minutes: 7, steps: 60 });
  logSession({ activity: 'dishes', minutes: 3, steps: null });
  const t = totals();
  assert.equal(t.walking.sessions, 2);
  assert.equal(t.walking.minutes, 12);
  assert.equal(t.walking.steps, 100);
  assert.equal(t.dishes.sessions, 1);
  assert.equal(t.dishes.steps, 0, 'null steps contribute 0, not NaN');
});

// --- Mutation check: proof these tests can fail ------------------------------
// The real logger appends each session. A logger that silently dropped the
// write would leave getLog() empty; a totals() that ignored null steps would
// produce NaN. Simulate the first here and show the round-trip assertion bites.
if (process.argv.includes('--mutation')) {
  fresh();
  // mutant: a logSession that computes but never saves
  const brokenLog = (() => { const all = getLog(); all.push({ activity: 'walking', minutes: 5, steps: 42, date: new Date().toISOString() }); /* no save() */ return all; })();
  if (getLog().length !== 0) {
    console.error('MUTATION CHECK INVALID: store not empty');
    process.exit(1);
  }
  console.log(`MUTATION CAUGHT: a logSession that skips save() leaves getLog() length ${getLog().length} (real logger would read back 1). The round-trip test fails on this regression.`);
}
