// Scripted cue lines per activity. Each cue points attention at a concrete
// sensation available *during that activity* — the "put it in gear" move: load
// the mind with the body instead of letting it rev in neutral.
//
// These are fixed scripts (not generated) because this is a static PWA with the
// browser's built-in voice; the variety comes from shuffling, not from a model.
// The opening/closing lines frame the session; the body lines are shuffled with
// no immediate repeat so the same cue never lands twice in a row.

export const ACTIVITIES = {
  walking: {
    label: 'Walking',
    // step-synced: cues fire every N steps, matched to cadence
    stepsPerCue: 16,
    open: 'Start walking at your own pace. Let the rhythm settle before you think about anything.',
    close: 'Ease to a stop. Notice how the whole body feels now, different from when you began.',
    body: [
      'Feel the weight rolling from your heel, through the arch, to the ball of your foot.',
      'Notice the moment each foot leaves the ground — the brief float before it lands again.',
      'Let your attention rest on the swing of your arms, loose at your sides.',
      'Feel the ground pushing back up through your soles with every step.',
      'Notice your breath finding its own pace against the rhythm of your steps.',
      'Feel the small shift of your weight from one side to the other.',
      'Sense the air moving across your face and hands as you move through it.',
      'Notice the contact of your clothes shifting against your skin as you walk.',
      'Let your shoulders drop. Feel the difference when they are not holding anything.',
      'Feel the length of your spine, carrying your head level and easy above your hips.',
      'Notice the temperature of the air — on your arms, at the back of your neck.',
      'Feel your feet again, specifically: which part touches first, this step, and this one.',
    ],
  },

  dishes: {
    label: 'Dishes',
    // time-based: cues fire on a timer
    secondsPerCue: 22,
    open: 'Settle in at the sink. There is nowhere else to be for these few minutes.',
    close: 'Let the last dish go. Notice the quiet of your hands now that they are still.',
    body: [
      'Feel the temperature of the water on your hands — exactly how warm, right now.',
      'Notice the weight of the dish changing as you lift it, turn it, set it down.',
      'Feel the texture under your fingers — smooth glass, rough grit, slick soap.',
      'Listen to the sounds: the running water, the clink, the squeak of a clean surface.',
      'Notice the slip of the suds between your fingers and the plate.',
      'Feel your feet on the floor, holding you steady at the sink.',
      'Sense the movement in your wrists and forearms as you scrub and rinse.',
      'Notice the smell of the soap, the steam, the kitchen around you.',
      'Feel the cool air where the water evaporates from your wet hands.',
      'Notice any hurry in your body, and let this one dish take exactly as long as it takes.',
      'Feel the moment a dish comes clean — the change in how it sounds and feels.',
      'Rest your attention on your breathing while your hands keep working on their own.',
    ],
  },

  stretching: {
    label: 'Stretching',
    secondsPerCue: 26,
    open: 'Come into an easy stretch — any one that feels good. Move slowly into it.',
    close: 'Release the stretch gently. Feel the body settle back, a little looser than before.',
    body: [
      'Find the edge of the stretch — the place where you feel it clearly but can still breathe.',
      'Breathe into the exact spot that is pulling, and feel it soften a little on the exhale.',
      'Notice the difference between the side that is stretching and the side that is resting.',
      'Feel the muscle lengthen — not forcing it, just allowing it, millimetre by millimetre.',
      'Sense where your weight is balanced, and the small work your body does to hold the shape.',
      'Notice any held breath, and let it flow instead.',
      'Feel the warmth building in the muscle as you stay with the stretch.',
      'Scan for tension somewhere you are NOT stretching — the jaw, the shoulders — and let it go.',
      'Notice the points of contact with the floor, holding and supporting you.',
      'Feel the stretch change as you hold it — easing, deepening, or asking you to back off.',
      'Sense the whole line of the stretch, from one end to the other, as a single pull.',
      'Rest here. Nothing to achieve — only the sensation of the body opening.',
    ],
  },
};

// A shuffled queue that never repeats the previous line immediately, and
// reshuffles when exhausted (first of the new shuffle != last spoken).
export class CueShuffler {
  constructor(lines) {
    this.lines = lines.slice();
    this.queue = [];
    this.last = null;
    this._refill();
  }
  _refill() {
    const q = this.lines.slice();
    for (let i = q.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [q[i], q[j]] = [q[j], q[i]];
    }
    // avoid an immediate repeat across the shuffle boundary
    if (this.last !== null && q.length > 1 && q[0] === this.last) {
      [q[0], q[1]] = [q[1], q[0]];
    }
    this.queue = q;
  }
  next() {
    if (this.queue.length === 0) this._refill();
    const line = this.queue.shift();
    this.last = line;
    return line;
  }
}
