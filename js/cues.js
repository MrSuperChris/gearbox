// Scripted cue lines per activity. Each cue points attention at a concrete
// sensation available *during that activity* — the "put it in gear" move: load
// the mind with the body instead of letting it rev in neutral.
//
// These are fixed scripts (not generated) because this is a static PWA with the
// browser's built-in voice; the variety comes from shuffling, not from a model.
//
// Every cue carries a SENSE tag (hearing / sight / touch / body / smell). Chris's
// walking review (2026-11-23) found the cues "focused very much on ... body and
// touch and feel, but not much about hearing or sight". So each activity now
// spreads across several senses, and CueShuffler enforces two rules:
//   * no two consecutive cues share a sense (across refills too), so attention
//     keeps rotating through the senses instead of dwelling on touch/body;
//   * each cue is spoken once per cycle before any repeats (a shuffle-bag), so
//     nothing recurs while the list still holds unheard cues.
// The opening/closing lines frame the session and sit outside the shuffle.

export const SENSE = Object.freeze({
  HEAR: 'hearing',
  SEE: 'sight',
  TOUCH: 'touch',   // touch / temperature
  BODY: 'body',     // body / movement / proprioception
  SMELL: 'smell',
});

// tiny constructor so the lists below stay readable
const c = (sense, text) => ({ sense, text });

export const ACTIVITIES = {
  walking: {
    label: 'Walking',
    // step-synced: cues fire every N steps, matched to cadence
    stepsPerCue: 16,
    open: 'Start walking at your own pace. Let the rhythm settle before you think about anything.',
    close: 'Ease to a stop. Notice how the whole body feels now, different from when you began.',
    body: [
      c(SENSE.HEAR, 'Pick out the sounds around you — the farthest one, then the nearest, then the quietest.'),
      c(SENSE.HEAR, 'Listen to your own footsteps landing, one after another, and the spaces between them.'),
      c(SENSE.HEAR, 'Notice a sound you had been tuning out, and let it come to the front for a moment.'),
      c(SENSE.HEAR, 'Hear the loudest layer right now — wind, traffic, birds — then let it sit in the background.'),

      c(SENSE.SEE, 'Soften your gaze and take in the whole width of what is in front of you at once.'),
      c(SENSE.SEE, 'Pick one colour and notice everywhere it appears as you move past.'),
      c(SENSE.SEE, 'Watch the ground a few steps ahead — the way it rises and turns under you.'),
      c(SENSE.SEE, 'Rest your eyes on the farthest thing you can see, then the nearest, then far again.'),

      c(SENSE.TOUCH, 'Feel the air on your face and hands — its temperature, and whether it is moving.'),
      c(SENSE.TOUCH, 'Feel the ground push back up through your soles with every step.'),
      c(SENSE.TOUCH, 'Notice your clothes shifting against your skin as you walk.'),
      c(SENSE.TOUCH, 'Feel the weight roll from your heel, through the arch, to the ball of each foot.'),

      c(SENSE.BODY, 'Let your attention rest on the easy swing of your arms at your sides.'),
      c(SENSE.BODY, 'Feel the small shift of your weight from one side to the other.'),
      c(SENSE.BODY, 'Let your shoulders drop, and feel the difference when they hold nothing.'),
      c(SENSE.BODY, 'Feel the length of your spine, carrying your head level and easy above your hips.'),
      c(SENSE.BODY, 'Notice your breath finding its own pace against the rhythm of your steps.'),

      c(SENSE.SMELL, 'Take one slow breath in through your nose and notice whatever it carries.'),
      c(SENSE.SMELL, 'Notice how the air smells different here than it did a minute ago.'),
      c(SENSE.SMELL, 'Catch any scent on the air — cut grass, rain, cooking — without holding on to it.'),
      c(SENSE.SMELL, 'Breathe in and notice whether the air smells warm or cold, green or dusty.'),
    ],
  },

  dishes: {
    label: 'Dishes',
    // time-based: cues fire on a timer
    secondsPerCue: 22,
    open: 'Settle in at the sink. There is nowhere else to be for these few minutes.',
    close: 'Let the last dish go. Notice the quiet of your hands now that they are still.',
    body: [
      c(SENSE.HEAR, 'Listen to the running water, the clink of the dishes, the squeak of a clean surface.'),
      c(SENSE.HEAR, 'Notice the change in sound the moment a dish comes clean under your hand.'),
      c(SENSE.HEAR, 'Hear the water shift in pitch as you move your hands through it.'),
      c(SENSE.HEAR, 'Pick out the quietest sound in the kitchen and rest on it for a moment.'),

      c(SENSE.TOUCH, 'Feel the temperature of the water on your hands — exactly how warm, right now.'),
      c(SENSE.TOUCH, 'Feel the texture under your fingers — smooth glass, rough grit, slick soap.'),
      c(SENSE.TOUCH, 'Notice the slip of the suds between your fingers and the plate.'),
      c(SENSE.TOUCH, 'Feel the cool air where the water evaporates from your wet hands.'),

      c(SENSE.BODY, 'Feel your feet on the floor, holding you steady at the sink.'),
      c(SENSE.BODY, 'Sense the movement in your wrists and forearms as you scrub and rinse.'),
      c(SENSE.BODY, 'Notice the weight of each dish change as you lift it, turn it, set it down.'),
      c(SENSE.BODY, 'Rest your attention on your breathing while your hands keep working on their own.'),

      c(SENSE.SMELL, 'Notice the smell of the soap, and how it lifts with the steam.'),
      c(SENSE.SMELL, 'Take one slow breath and notice the warm, wet smell of the water.'),
      c(SENSE.SMELL, 'Catch any scent from the kitchen around you — food, citrus, detergent.'),
      c(SENSE.SMELL, 'Breathe in through your nose and notice how damp and warm the air is here.'),

      c(SENSE.SEE, 'Watch the light catch the film of water sliding off a rinsed dish.'),
      c(SENSE.SEE, 'Notice the bubbles — how they cluster, shine, and pop in the sink.'),
      c(SENSE.SEE, 'Follow the water as it runs off your hands and spirals down the drain.'),
      c(SENSE.SEE, 'Look at one dish coming clean, the dull film giving way to a clear surface.'),
    ],
  },

  stretching: {
    label: 'Stretching',
    secondsPerCue: 26,
    open: 'Come into an easy stretch — any one that feels good. Move slowly into it.',
    close: 'Release the stretch gently. Feel the body settle back, a little looser than before.',
    body: [
      c(SENSE.BODY, 'Find the edge of the stretch — clear enough to feel, easy enough to breathe.'),
      c(SENSE.BODY, 'Feel the muscle lengthen — not forcing it, just allowing it, bit by bit.'),
      c(SENSE.BODY, 'Notice the difference between the side that is stretching and the side that rests.'),
      c(SENSE.BODY, 'Sense where your weight is balanced, and the small work holding the shape.'),
      c(SENSE.BODY, 'Feel the stretch change as you hold it — easing, deepening, or asking you to back off.'),

      c(SENSE.TOUCH, 'Notice the points of contact with the floor, holding and supporting you.'),
      c(SENSE.TOUCH, 'Feel the warmth building in the muscle as you stay with the stretch.'),
      c(SENSE.TOUCH, 'Feel where your clothes or the floor meet your skin along the stretched line.'),
      c(SENSE.TOUCH, 'Notice the temperature of the air on the skin that is most open right now.'),

      c(SENSE.HEAR, 'Listen to your breath moving in and out, slower than the thoughts behind it.'),
      c(SENSE.HEAR, 'Notice the quiet of the room, and any small sound inside it.'),
      c(SENSE.HEAR, 'Hear the faint sounds of the house or street without following any of them.'),
      c(SENSE.HEAR, 'Listen for the softest sound you can find, and let it hold your attention.'),

      c(SENSE.SEE, 'Soften your gaze on one still point in front of you, or let your eyes close.'),
      c(SENSE.SEE, 'If your eyes are open, notice the light in the room without studying it.'),
      c(SENSE.SEE, 'Let your eyes go unfocused and take in the whole space at once.'),
      c(SENSE.SEE, 'Rest your gaze downward along the line of the stretch, soft and unhurried.'),
    ],
  },
};

// Fisher-Yates in place.
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// A shuffle-bag over cue objects: it deals the whole list once (in a random
// order) before any cue repeats, and it arranges each deal so no two adjacent
// cues share a sense — including across the seam where one deal meets the next.
//
// How the no-same-sense arrangement is built: group the cues by sense, then
// repeatedly take one from the sense with the MOST cues left (ties broken at
// random) that isn't the sense just placed. Always draining the largest group
// first is the classic "reorganize so no two adjacent are equal" greedy — it is
// what stops a dominant sense from being stranded at the tail with no room to
// separate it. With the balanced lists above (no sense is more than a third of a
// list) a valid arrangement always exists, so the stranded-tail fallback below
// is a safety net, not a path these lists ever take. `last` seeds the previous
// sense from the cue spoken just before the refill, so the rule holds at the seam.
export class CueShuffler {
  constructor(cues) {
    this.cues = cues.slice();
    this.queue = [];
    this.last = null; // last cue object dealt (carries the sense across refills)
    this._refill();
  }

  _refill() {
    const bySense = new Map();
    for (const cue of this.cues) {
      if (!bySense.has(cue.sense)) bySense.set(cue.sense, []);
      bySense.get(cue.sense).push(cue);
    }
    for (const arr of bySense.values()) shuffle(arr);

    const out = [];
    let prevSense = this.last ? this.last.sense : null;
    let left = this.cues.length;
    while (left > 0) {
      let bestCount = -1;
      let ties = [];
      for (const [sense, arr] of bySense) {
        if (arr.length === 0 || sense === prevSense) continue;
        if (arr.length > bestCount) { bestCount = arr.length; ties = [sense]; }
        else if (arr.length === bestCount) ties.push(sense);
      }
      let sense;
      if (ties.length === 0) {
        // Only the previous sense still has cues (possible only if one sense
        // outnumbers all the others combined — not the case for these lists).
        // Emitting it is the single unavoidable same-sense adjacency.
        sense = prevSense;
      } else {
        sense = ties[Math.floor(Math.random() * ties.length)];
      }
      out.push(bySense.get(sense).pop());
      prevSense = sense;
      left--;
    }
    this.queue = out;
  }

  // Return the next cue object { sense, text }.
  nextCue() {
    if (this.queue.length === 0) this._refill();
    const cue = this.queue.shift();
    this.last = cue;
    return cue;
  }

  // Back-compat: session.js speaks a plain string.
  next() {
    return this.nextCue().text;
  }
}
