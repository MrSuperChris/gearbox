// The cue script for each activity, and the planner that turns it into one
// session: an ordered list of recorded clips and the silences between them.
//
// Shape (Chris, 2026-11-30, after reading the Healthy Minds research in
// docs/research-healthy-minds.md):
//   open      -> one settling line
//   anchor    -> the activity's main sensation (feet, hands in water, the stretch)
//   widen     -> the other senses, never the same sense twice in a row, and
//                alternating narrow focus with wide focus where the list allows
//   check-in  -> every 4th cue: "your mind wandered, that's fine, come back"
//                (meta-awareness, the core skill in the Healthy Minds framework)
//   appreciate-> one appreciation / kindness line just before the close
//   close     -> one closing line
// Every cue is followed by SILENCE_SEC of silence: these are nudges, and the
// listener needs time to actually do what the cue suggests ("way to rapid").
//
// Wording rule: an invitation, not an order ("you might notice", "see if you
// can"), one thing per cue, short enough to say in about 6 seconds.
//
// Every line has a recorded clip (audio/cues/<id>.mp3, made by audio/generate.py).
// A clip's id is <activity>/<phase>-<n>, so editing a line means re-running the
// generator; test/cues.test.mjs fails if a clip is missing or its text is stale.

export const SILENCE_SEC = 30;
export const CHECKIN_EVERY = 4; // every 4th cue after the opening is a check-in

export const SENSE = Object.freeze({
  HEAR: 'hearing',
  SEE: 'sight',
  TOUCH: 'touch',   // touch / temperature
  BODY: 'body',     // body / movement / breath
  SMELL: 'smell',
});
const { HEAR, SEE, TOUCH, BODY, SMELL } = SENSE;
const N = 'narrow', W = 'wide';
const w = (sense, scope, text) => ({ sense, scope, text });

export const ACTIVITIES = {
  walking: {
    label: 'Walking',
    anchorLabel: 'anchor: your steps',
    open: 'Start walking at an easy pace. For the next few minutes, there is nothing to get right.',
    anchor: [
      'See if you can feel each foot as it meets the ground.',
      'You might notice the roll of each step, from heel to toe.',
      'Let your attention rest on the rhythm of your steps. Left, right, left.',
      'Notice which part of your foot touches down first.',
      'Feel the moment one foot lifts while the other one carries you.',
      'See if you can sense your weight shifting from side to side.',
      'Let the pace be whatever it is. Just feel your legs doing the walking.',
    ],
    widen: [
      w(HEAR, N, 'Listen for the farthest sound you can find.'),
      w(HEAR, W, 'You might let all the sounds around you arrive at once, near and far.'),
      w(HEAR, N, 'See if you can hear your own footsteps among the other sounds.'),
      w(HEAR, W, 'Notice a sound you had been tuning out, and let it in.'),
      w(SEE, W, 'Let your gaze soften, and take in the whole scene ahead of you.'),
      w(SEE, N, 'Choose one colour, and see where it shows up as you walk.'),
      w(SEE, N, 'Rest your eyes on something far away. Then on something close.'),
      w(SEE, W, 'Notice the light and shadow, wherever they fall around you.'),
      w(TOUCH, N, 'Feel the air on your face. Is it cool or warm, still or moving?'),
      w(TOUCH, N, 'Notice your hands. Are they warm or cool, loose or tight?'),
      w(TOUCH, W, 'See if you can feel your clothes moving against your skin.'),
      w(SMELL, N, 'Take a slow breath through your nose, and notice what it carries.'),
      w(SMELL, W, 'Notice whether the air smells different here than it did a minute ago.'),
      w(BODY, W, 'Let your attention take in your whole body, walking.'),
      w(BODY, N, 'Notice your arms swinging, without changing how they move.'),
      w(BODY, N, 'See if your shoulders would like to drop a little.'),
      w(BODY, W, 'Feel your breath moving with the rhythm of your walk.'),
    ],
    checkin: [
      'If your mind has wandered, that is fine. Noticing is the practice. Come back to your feet.',
      'You might check where your attention is right now. Then gently return to your steps.',
      'Thinking is what minds do. When you notice it, let the next step bring you back.',
      'If you have been on autopilot, just notice that, and feel the next footfall.',
      'No need to push thoughts away. Let them be there, and feel the ground under you.',
      'Wherever your mind went, welcome back. Feel the rhythm of walking again.',
    ],
    appreciate: [
      'As you walk, you might take a moment to appreciate whoever made this path.',
      'See if you can feel some thanks for a body that carries you, step after step.',
      'You might think of one person you will see today, and quietly wish them well.',
    ],
    close: 'Let yourself slow to a stop. Notice how your body feels now, compared to when you began.',
  },

  dishes: {
    label: 'Dishes',
    anchorLabel: 'anchor: your hands',
    open: 'Settle in at the sink. For these few minutes, the dishes are the whole job.',
    anchor: [
      'See if you can feel the exact temperature of the water on your hands.',
      'Notice the weight of the dish in your hand as you lift it.',
      'Feel the texture under your fingers. Smooth, rough, slippery.',
      'Let your attention rest in your hands, doing the work.',
      'You might notice the moment a dish turns from greasy to clean under your fingers.',
      'Feel the water running over your wrists and fingers.',
      'Notice how your grip changes as you turn each dish.',
    ],
    widen: [
      w(HEAR, W, 'Listen to the water, its splash and its steady pour.'),
      w(HEAR, N, 'Notice the small sounds. A clink, a squeak, a drip.'),
      w(HEAR, W, 'Let the sounds from the rest of the house, or the street, come in too.'),
      w(HEAR, N, 'See if you can hear the sound change when a dish comes clean.'),
      w(SEE, N, 'Watch the light in the bubbles as they gather and pop.'),
      w(SEE, N, 'Follow the water as it sheets off a rinsed plate.'),
      w(SEE, W, 'Let your eyes take in the whole sink, the counter, and whatever is beyond it.'),
      w(SEE, N, 'Look closely at one dish as it comes clean.'),
      w(TOUCH, W, 'Notice the warm, damp air rising around your face and arms.'),
      w(TOUCH, N, 'Feel the cool air on your wet hands when you lift them out.'),
      w(SMELL, N, 'Take a slow breath, and notice the smell of the soap.'),
      w(SMELL, W, 'Notice any other smells in the kitchen. Food, coffee, the warm water.'),
      w(BODY, N, 'Feel your feet on the floor, holding you steady at the sink.'),
      w(BODY, W, 'Notice your shoulders and your back. See if anything wants to soften.'),
      w(BODY, W, 'Let your breath move on its own, while your hands keep working.'),
      w(BODY, N, 'Sense the motion in your wrists and forearms as you scrub.'),
    ],
    checkin: [
      'If your mind has wandered, that is fine. Noticing is the practice. Come back to your hands.',
      'You might check where your attention is right now. Then return to the warm water.',
      'If you have started planning or replaying, just notice it, and feel the next dish.',
      'Thoughts will come. Let them pass, and feel the water again.',
      'If you have been on autopilot, that is okay. Notice what your hands are doing right now.',
      'Wherever your mind went, welcome back. Feel the dish in your hands.',
    ],
    appreciate: [
      'You might think about the people who grew and made the food these dishes held.',
      'See if you can appreciate having clean, warm water, right here at the tap.',
      'You might think of someone you have shared a meal with, and quietly wish them well.',
    ],
    close: 'Let the last dish go. Notice your hands, still now, and how you feel.',
  },

  stretching: {
    label: 'Stretching',
    anchorLabel: 'anchor: the stretch',
    open: 'Come into an easy stretch, any one that feels good. Move slowly into it.',
    anchor: [
      'Find the edge of the stretch, where you can feel it, but still breathe easily.',
      'Notice exactly where you feel the stretch the most.',
      'See if the stretch changes as you stay with it. Easing, or deepening.',
      'You might let the muscle lengthen on its own, without forcing it.',
      'Compare the side that is stretching with the side that is resting.',
      'Notice the small effort it takes to hold this shape.',
      'When you are ready, move slowly into a new stretch, and feel it begin.',
    ],
    widen: [
      w(BODY, N, 'Feel your breath. You might let the out-breath be a little longer.'),
      w(BODY, W, 'Let your attention take in your whole body, from your feet to your head.'),
      w(BODY, N, 'Notice your jaw and your hands. See if either one wants to soften.'),
      w(TOUCH, N, 'Notice where your body touches the floor, and how it holds you.'),
      w(TOUCH, N, 'Feel any warmth building in the muscles you are stretching.'),
      w(TOUCH, W, 'Notice the air on your skin, wherever it is uncovered.'),
      w(HEAR, N, 'Listen for the quietest sound in the room.'),
      w(HEAR, W, 'Let the sounds of the house or the street come and go, without following them.'),
      w(HEAR, N, 'Listen to your breath as it moves in, and out.'),
      w(SEE, W, 'If your eyes are open, let them soften and take in the whole room.'),
      w(SEE, N, 'Rest your gaze on one still spot, or let your eyes close.'),
      w(SEE, W, 'Notice the light in the room, and where it is brightest.'),
      w(SMELL, N, 'Take a slow breath through your nose, and notice how the room smells.'),
      w(SMELL, W, 'Notice whether the air feels fresh or close, warm or cool, as you breathe.'),
    ],
    checkin: [
      'If your mind has wandered, that is fine. Noticing is the practice. Come back to the stretch.',
      'You might check where your attention is right now. Then return to your breath.',
      'Thoughts will come and go. Let them, and feel the stretch again.',
      'If you have been on autopilot, just notice it, and find where the stretch is now.',
      'No need to force anything. Come back to what your body is feeling.',
      'Wherever your mind went, welcome back. Feel the next breath.',
    ],
    appreciate: [
      'You might take a moment to thank your body for all it carries you through.',
      'See if you can feel some kindness toward any part of you that is stiff or sore.',
      'You might think of someone who could use some ease today, and wish them well.',
    ],
    close: 'Release the stretch gently. Notice how your body feels now, a little looser than before.',
  },
};

// ---- clip ids ---------------------------------------------------------------

const LIST_PHASES = ['anchor', 'widen', 'checkin', 'appreciate'];

// Every line of every activity as {id, text, phase, sense?, scope?}. The
// generator records one clip per entry; the planner works in these objects.
export function clipsFor(key) {
  const act = ACTIVITIES[key];
  const out = [{ id: `${key}/open`, phase: 'open', text: act.open }];
  for (const phase of LIST_PHASES) {
    act[phase].forEach((item, i) => {
      const o = typeof item === 'string' ? { text: item } : { ...item };
      out.push({ id: `${key}/${phase}-${i + 1}`, phase, ...o });
    });
  }
  out.push({ id: `${key}/close`, phase: 'close', text: act.close });
  return out;
}

export function allClips() {
  return Object.keys(ACTIVITIES).flatMap(clipsFor);
}

// ---- ordering ---------------------------------------------------------------

function shuffled(a, rng) {
  const q = a.slice();
  for (let i = q.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [q[i], q[j]] = [q[j], q[i]];
  }
  return q;
}

// Order the widen cues so no two neighbours share a sense, and neighbours
// alternate narrow/wide focus where the list allows. Greedy: at each step keep
// only cues that differ from the previous one in sense AND scope (relax scope,
// then sense, only if nothing qualifies), then take from the sense with the
// most cues left, so no sense is stranded at the end and forced to repeat.
export function orderWiden(cues, rng = Math.random) {
  const left = shuffled(cues, rng);
  const out = [];
  let prev = null;
  while (left.length) {
    const differ = (c, scope) => !prev || (c.sense !== prev.sense && (!scope || c.scope !== prev.scope));
    let pool = left.filter((c) => differ(c, true));
    if (!pool.length) pool = left.filter((c) => differ(c, false));
    if (!pool.length) pool = left;
    const count = (s) => left.filter((c) => c.sense === s).length;
    const most = Math.max(...pool.map((c) => count(c.sense)));
    const best = pool.filter((c) => count(c.sense) === most);
    const pick = best[Math.floor(rng() * best.length)];
    left.splice(left.indexOf(pick), 1);
    out.push(pick);
    prev = pick;
  }
  return out;
}

// ---- the session plan -------------------------------------------------------

// Build one session: segments [{clip}|{silence: seconds}] whose total length is
// targetSec. dur(id) gives a clip's spoken length in seconds (from the recorded
// audio). Check-ins sit at every CHECKIN_EVERY-th cue; the first ~30% of the
// other cues are anchor cues, the rest widen. Leftover time (less than one cue)
// is added to the silence before the appreciation line.
export function planSession(key, targetSec, dur, rng = Math.random) {
  const clips = clipsFor(key);
  const by = (phase) => clips.filter((c) => c.phase === phase);
  const open = by('open')[0];
  const close = by('close')[0];
  const appreciate = shuffled(by('appreciate'), rng)[0];

  const fixed = dur(open.id) + SILENCE_SEC + dur(appreciate.id) + SILENCE_SEC + dur(close.id);
  const budget = targetSec - fixed;

  const anchors = shuffled(by('anchor'), rng);
  const checkins = shuffled(by('checkin'), rng);
  const widen = orderWiden(by('widen'), rng);
  const avg = clips.reduce((s, c) => s + dur(c.id), 0) / clips.length;
  const roughCount = Math.max(1, Math.floor(budget / (avg + SILENCE_SEC)));
  const anchorTarget = Math.min(anchors.length, Math.max(2, Math.round(roughCount * 0.3)));

  const middle = [];
  let used = 0;
  let regular = 0;
  const queues = { anchor: anchors, checkin: checkins, widen };
  const refill = { anchor: () => shuffled(by('anchor'), rng), checkin: () => shuffled(by('checkin'), rng),
    widen: () => orderWiden(by('widen'), rng) };
  for (let i = 0; ; i++) {
    let kind = (i + 1) % CHECKIN_EVERY === 0 ? 'checkin'
      : regular < anchorTarget ? 'anchor' : 'widen';
    if (kind === 'anchor' && !queues.anchor.length) kind = 'widen';
    if (!queues[kind].length) queues[kind] = refill[kind](); // only on very long sessions
    const next = queues[kind][0];
    const cost = dur(next.id) + SILENCE_SEC;
    if (used + cost > budget) break;
    queues[kind].shift();
    middle.push(next);
    used += cost;
    if (kind !== 'checkin') regular++;
  }
  const leftover = Math.max(0, budget - used);

  const segments = [{ clip: open }, { silence: SILENCE_SEC }];
  for (const c of middle) segments.push({ clip: c }, { silence: SILENCE_SEC });
  if (segments.length && leftover) segments[segments.length - 1].silence += leftover;
  segments.push({ clip: appreciate }, { silence: SILENCE_SEC }, { clip: close });
  return segments;
}
