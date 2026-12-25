// How each game is played, and how nice it is on each device. Words and
// numbers only, so the town, the games and the tests can all read it.
//
// goal, lose   one sentence each
// spots        what to look at in assets/howto/<id>.webp: [% across, % down, what it is]
// touch, mouse the controls: [pictures, what they do]. Pictures are listed in howto.js.
//              A list of keys starts with "keys", such as "keys ← →".
// dose         what the super move, Maximum Daily Dose, does here
// tip          the one thing worth knowing before a first go
// fit          upright, sideways and computer: 'great', 'fine' or 'rough'. Anything
//              rough has a `why`, shown before the game opens. Judge it by playing.

export const HOWTO = {
  siege: {
    goal: 'Cure every zombie before it reaches the counter.',
    lose: 'Each one that gets through empties a shelf. No shelves left and the shift is over.',
    spots: [[39, 38, 'Zombies: dose them'], [51, 72, 'Cured customers: sell to them'], [77, 86, 'Slam: cures a crowd']],
    touch: [['tap', 'Tap a zombie to dose it. Tough ones need a few.'], ['tap', 'Tap a cured customer once to sell them something extra.'], ['tap', 'Press Slam when it glows gold.']],
    mouse: [['click', 'Click a zombie to dose it. Tough ones need a few.'], ['click', 'Click a cured customer once to sell them something extra.'], ['keys Space', 'Slam, when the button glows gold.']],
    tip: 'Dose whoever is closest first. Cures fill the slam.',
    dose: 'Everyone on the street is cured, and a boss loses a big share.',
    fit: { upright: 'great', sideways: 'fine', computer: 'fine' },
  },
  fling: {
    goal: 'Fling giant tablets at the boats. The fizz cures whoever it touches.',
    lose: 'Run out of tablets with zombies still aboard and you start the boat again.',
    spots: [[33, 17, 'He flings from up here'], [58, 18, 'Your tablet, in the air'], [51, 82, 'Zombies to cure'], [73, 91, 'Tablets left']],
    touch: [['pull', 'Drag back anywhere, then let go to fling. Further is harder.'], ['tap', 'Tap while it flies to make it fizz early.']],
    mouse: [['m-pull', 'Hold the button, drag back, then let go to fling.'], ['click', 'Click while it flies to make it fizz early.'], ['keys ↑ ↓ ← →', 'Or aim with the arrows: up and down for angle, left and right for power.'], ['keys Space', 'Fling, then again to fizz.']],
    tip: 'A tablet that lands in the river still fizzes, and tips the boats.',
    dose: 'Foam rolls over the boat and gives everyone aboard half their course.',
    fit: { upright: 'great', sideways: 'fine', computer: 'fine' },
  },
  swipe: {
    goal: 'Pop the flying packs so the tablets rain on the zombies below.',
    lose: 'A zombie that reaches the stall takes a shelf. You have five.',
    spots: [[29, 43, 'Swipe along the arrow'], [6, 74, 'Tablets cure these'], [49, 88, 'Protect the stall']],
    touch: [['swipe', 'Swipe along the middle of a pack to pop both rows.'], ['swipe', 'Tablets fly the way you swipe, so swipe towards the zombies.']],
    mouse: [['m-flick', 'Flick the pointer along the middle of a pack. No need to hold the button.'], ['m-flick', 'Tablets fly the way you swipe, so swipe towards the zombies.']],
    tip: 'Never touch a cane toad, or he has to stop and wash his hands.',
    dose: 'Everyone on screen is cured, and a boss loses a big share.',
    fit: { upright: 'great', sideways: 'fine', computer: 'great' },
  },
  garden: {
    goal: 'Plant herbs in the rows to cure zombies before they reach the back fence.',
    lose: 'Each zombie at the fence breaks a paling. No palings, no garden.',
    spots: [[21, 20, 'Pick a herb, if you have the spite'], [57, 40, 'Plant it in their path'], [44, 88, 'Protect the fence'], [87, 83, 'Golden capsule: doses everyone']],
    touch: [['tap', 'Tap a herb, then a spot. Or drag it there.'], ['tap', 'Tap cured customers to sell to them, and bin chickens to shoo them.'], ['tap', 'Tap the golden capsule when it is full.']],
    mouse: [['click', 'Click a herb, then a spot.'], ['click', 'Click cured customers to sell to them, and bin chickens to shoo them.'], ['keys 1 – 8', 'Pick a herb. Arrows move it and Enter plants it.'], ['keys G', 'Golden capsule, when it is full.']],
    tip: 'Herbs work faster beside different neighbours. Gold dots show how good a spot is.',
    dose: 'A wave cures everyone in the garden, and the committee loses a big share.',
    fit: { upright: 'great', sideways: 'great', computer: 'great' },
  },
  battle: {
    goal: 'Out-attitude the rival’s pet by picking the move that beats theirs.',
    lose: 'You lose when your pet’s blister pack runs out.',
    spots: [[59, 9, 'The clue: what is it about to do?'], [66, 72, 'Pick the move that beats it'], [5, 19, 'Your pet’s health']],
    touch: [['tap', 'Read the clue, then tap a move.'], ['ring', 'Tap when the closing ring meets the dashed one, to hit harder.']],
    mouse: [['click', 'Read the clue, then click a move.'], ['keys 1 2 3', 'Or press a number. 4 is the signature move, 5 is the bag and 6 swaps pets.'], ['keys Space', 'Press when the closing ring meets the dashed one, to hit harder.']],
    tip: 'Brash beats cute. Cute beats sly. Sly beats brash.',
    dose: 'He steps in himself: their pet tires a lot, and you still get your turn.',
    fit: { upright: 'great', sideways: 'great', computer: 'fine' },
  },
  match: {
    goal: 'Line up three pills of the kind each zombie needs, to cure it before it climbs the steps.',
    lose: 'Each zombie that gets in breaks a hinge on the screen door. Lose the last one and you close.',
    spots: [[17, 73, 'This one needs 8 blue pills'], [70, 40, 'Make lines of three'], [59, 91, 'Hinges left'], [97, 79, 'Pestle: clears one kind']],
    touch: [['swipe', 'Swipe a pill to swap it with the one beside it.'], ['tap', 'When the pestle is ready, tap it, then tap a pill to clear every one like it.'], ['tap', 'Tap the shelf during a long chain to speed it up.']],
    mouse: [['m-swipe', 'Drag a pill onto the one beside it. Or click one, then the other.'], ['keys ← ↑ ↓ →', 'Or move with the arrows. Enter picks a pill up and an arrow swaps it.'], ['keys G', 'Pestle, then pick a pill to clear every one like it.'], ['click', 'Click the shelf during a long chain to speed it up.']],
    tip: 'The shop leans the way you swipe. Lean left to roll bottles down the steps.',
    dose: 'Everyone on the steps is cured. It doesn\'t use up a move.',
    fit: { upright: 'great', sideways: 'great', computer: 'great' },
  },
  chase: {
    goal: 'Run from the giant bin chicken and get to the end with some sandwich left.',
    lose: 'Bumps and beaks cost fillings. Get hit with nothing but bread left and it is over.',
    spots: [[38, 36, 'Your sandwich, and your health'], [62, 52, 'Grab fillings'], [42, 88, 'Her shadow: get out of it'], [97, 79, 'Decoy lunch']],
    touch: [['sideways', 'Drag left and right to steer.'], ['up', 'Swipe up to jump.'], ['down', 'Swipe down to slide.'], ['tap', 'Tap to throw a bite at the nearest zombie. It costs a filling.']],
    mouse: [['keys ← →', 'Steer. Or point with the mouse and he runs there.'], ['keys ↑ ↓', 'Jump and slide.'], ['keys Space', 'Or click, to throw a bite at the nearest zombie. It costs a filling.'], ['keys G', 'Throw the decoy lunch, when it is full.']],
    tip: 'Her shadow follows you, then stops. Be somewhere else when the beak lands.',
    dose: 'Everyone ahead is cured, and the ibis leaves you alone for a while.',
    fit: { upright: 'great', sideways: 'fine', computer: 'great' },
  },
  tower: {
    goal: 'Put gear in the yards to cure zombies on their way up the hill.',
    lose: 'Each one that reaches the top knocks out a stilt. No stilts, no pharmacy.',
    spots: [[6, 7, 'Favours: spend them on gear'], [39, 26, 'Put gear in a yard'], [22, 90, 'Zombies climb the road'], [97, 28, 'Bring the next lot up']],
    touch: [['tap', 'Tap a yard, tap some gear, then tap the gear again to put it there.'], ['tap', 'Tap the road to send the pharmacist there.'], ['tap', 'Tap the big green button to bring the next lot up.']],
    mouse: [['click', 'Click a yard, click some gear, then click the gear again to put it there.'], ['click', 'Click the road to send the pharmacist there, or walk him with W A S D.'], ['keys N', 'Bring the next lot up. F is double speed, and X gives back the gear you picked.'], ['keys Space', 'Pestle, when it is full. It knocks everyone near him down the hill.']],
    tip: 'Low yards work faster. High yards reach further. Spills run downhill and keep curing.',
    dose: 'A wave cures everyone on the road. It only dents the removalists.',
    fit: { upright: 'great', sideways: 'fine', computer: 'great' },
  },
  stealth: {
    goal: 'Find everything on the list, pay the right money, then leave without being caught.',
    lose: 'Three grabs and the night is over. If there is light on you, they can see you.',
    spots: [[37, 5, 'Your shopping list'], [70, 17, 'Torchlight: stay out of it'], [50, 80, 'The way out'], [11, 77, 'Coins to pay with, or throw']],
    touch: [['drag', 'Drag a little to sneak, further to walk. Walking is louder.'], ['tap', 'Tap a coin, then the floor. They go to look at the noise.'], ['tap', 'The big button does what it says: pay, dose or pose.']],
    mouse: [['keys ← ↑ ↓ →', 'Walk. Hold Shift to sneak.'], ['keys 1 – 6', 'Pick a coin, then click the floor to throw it. They go to look.'], ['keys Space', 'The big button: pay, dose or pose.']],
    tip: 'Come up behind a zombie to dose it.',
    dose: 'Everyone close by is cured without a sound, and nobody sees you.',
    fit: { upright: 'great', sideways: 'fine', computer: 'great' },
  },
  autochess: {
    goal: 'Hire a team, stand them on the dance floor, and let them cure the crowd.',
    lose: 'Zombies left at the end of a night cost you licence. Run out and the season ends.',
    spots: [[29, 53, 'Lit tiles work twice as fast'], [42, 42, 'The crowd to cure'], [92, 73, 'Pestle: lights the whole floor'], [68, 14, 'Your licence']],
    touch: [['drag', 'Drag someone from the queue to your side of the floor.'], ['drag', 'Drag one onto another to hand over their notes and level them up.'], ['tap', 'Tap Open the doors when you are ready. Then all you do is the pestle.']],
    mouse: [['m-drag', 'Drag someone from the queue to your side of the floor.'], ['m-drag', 'Drag one onto another to hand over their notes and level them up. Or pick one, press G, then use the arrows and Enter.'], ['keys O', 'Open the doors, when you are ready.'], ['keys Space', 'Pestle, when it is full.']],
    tip: 'Two or more with the same habit make each other better. The front of the queue is cheapest.',
    dose: 'Up to a quarter of the crowd is cured while everyone dances for a bar.',
    fit: { upright: 'great', sideways: 'fine', computer: 'great' },
  },
  runner: {
    goal: 'You are the bus. Run into zombies to pick them up, and drop them at the stops.',
    lose: 'The clock is the timetable. Reach stops to add time. At zero, the service ends.',
    spots: [[36, 40, 'Run into them'], [61, 10, 'Time left'], [91, 78, 'Express: smash through everything']],
    touch: [['sideways', 'Swipe left or right to change lanes.'], ['up', 'Swipe up to jump.'], ['down', 'Swipe down to kneel.'], ['tap', 'Tap Express when it is full.']],
    mouse: [['keys ← →', 'Change lanes.'], ['keys ↑ ↓', 'Jump and kneel.'], ['click', 'Or click beside, above or below him to move that way.'], ['keys Space', 'Go express, when it is full.']],
    tip: 'Be in the left lane at a stop, or nobody gets off and pays.',
    dose: 'Everyone in sight up the road gets aboard at once.',
    fit: { upright: 'great', sideways: 'fine', computer: 'great' },
  },
  platform: {
    goal: 'Climb the bridge and cure everyone asleep on it.',
    lose: 'Your harness catches you when you fall, until you run out of clips.',
    spots: [[42, 72, 'Slam the steel they sleep on'], [36, 44, 'Snore bubbles: bounce on them'], [10, 13, 'Clips left'], [18, 24, 'Scripts to find']],
    touch: [['pad', 'Left thumb on the arrows to run.'], ['hold', 'Right thumb on Jump. Hold it to go higher.'], ['tap', 'Tap Pestle to slam. It cures everybody on that piece of steel.']],
    mouse: [['keys ← →', 'Run.'], ['keys Space', 'Jump. Hold it to go higher.'], ['keys X', 'Slam the pestle. It cures everybody on that piece of steel.']],
    tip: 'Jump straight after a slam on steel to go much higher.',
    dose: 'A ring crosses gaps and cures sleepers. Some still have to be seen in person.',
    fit: { upright: 'great', sideways: 'fine', computer: 'great' },
  },
  glide: {
    goal: 'Glide over the hills on your coat, staying ahead of the storm.',
    lose: 'Let the storm soak you and you go soggy. That is the end of the round.',
    spots: [[25, 29, 'Everyone you cure hangs on'], [50, 61, 'Hold going down, let go going up'], [51, 14, 'How far ahead of the storm'], [96, 78, 'Fold: become a paper dart']],
    touch: [['hold', 'Hold anywhere going down a hill, to dive.'], ['lift', 'Let go going up, to sail off the top.'], ['tap', 'Tap Fold when it is full.']],
    mouse: [['keys Space', 'Hold going down a hill to dive. Let go going up to sail off the top.'], ['m-hold', 'Or hold the mouse button.'], ['keys F', 'Fold, when it is full.']],
    tip: 'Land along a slope, not into it. The faster he goes, the further the cure reaches.',
    dose: 'One beat of giant wings cures everyone close and blows the storm back.',
    fit: { upright: 'great', sideways: 'great', computer: 'great' },
  },
};

/** What to say before a game opens on this kind of screen, or '' if it's nice there. */
export function warning(id, screen) {
  const { fit } = HOWTO[id] ?? {};
  if (!fit) return '';
  if (fit[screen] !== 'rough') return '';
  const better = [['upright', 'a phone'], ['sideways', 'a phone held sideways'], ['computer', 'a computer']].filter(([s]) => fit[s] === 'great' && s !== screen);
  // Turning the phone is easier than finding another device.
  const turn = { upright: 'sideways', sideways: 'upright' }[screen];
  if (turn && fit[turn] !== 'rough') return `Turn your phone ${turn} for this one. ${fit.why[screen]}`;
  return `${better.length ? `Better on ${better[0][1]}` : 'Not at its best here'}. ${fit.why[screen]}`;
}
