// Numbers and words for The Last Dose. No rules here, only what they use.
//
// The field is always 1000 units tall. Its width follows the screen, from a
// narrow phone to a wide window, so patterns are spaced in units, not shares.

export const FIELD = { tall: 1000, narrow: 430, wide: 1500 };
export const ROOF = { back: 815, front: 890 }; // where his feet can go
export const HERO = {
  radius: 12, badge: 80,      // only the badge on his chest can be hit, this far above his feet
  drag: 1500, keys: 560,      // top speeds, chasing a pointer or on the keys
  every: 0.14, pace: 1150,    // his throwing arm
  reach: 165, near: 0.3,      // doses for zombies on the roof
  patience: 3, safe: 2.1,     // hearts, and the breather after losing one
};
export const SPECIAL = { damage: 16, hits: 150, perCure: 0.035 };
export const EASIER = { pace: 0.78, gap: 1.35, health: 0.72, patience: 5 };
export const BONUS = 600; // for curing the big fellow himself

// How big he is, phase by phase. He started out big.
export const GROWTH = [1, 1, 1.08, 1.2, 1.3, 1.38];

export const PHASES = [
  null,
  { id: 'pitch', name: 'The Pitch', health: 84, strips: 3, strip: 32, pace: 0.82,
    rule: 'He drinks to heal. Dose the bottle first, then him.',
    says: 'Friend. FRIEND. What if I told you water was just the beginning?',
    beaten: 'The label is off. Whatever the bottom half said, he cut it off himself.',
    look: { sky: '#ff7a3c', deep: '#3a1050', glow: '#ffb03c' } },
  { id: 'terms', name: 'Terms and Conditions', health: 235, dose: 0.5, clause: 11, pace: 1,
    rule: 'Slip through the gaps. Catch the teal clause: it costs him.',
    says: 'By being underneath me, you have already agreed.',
    beaten: 'Clause 41 applies. He has read it. It took him a while.',
    look: { sky: '#b05ad0', deep: '#1d1040', glow: '#e6c8ff' } },
  { id: 'series', name: 'Series B', health: 330, pace: 1.12,
    rule: 'Hide behind the shopfronts. Cure the crowd: they throw doses too.',
    says: 'Four hundred stores! I have not been inside one!',
    beaten: 'The four hundred stores have been marked down to eleven.',
    look: { sky: '#ff3d7f', deep: '#30093c', glow: '#ff9ac0' } },
  { id: 'hand', name: 'I Need a Hand', health: 340, pace: 1.14,
    rule: 'Everybody came. Stay on your feet.',
    says: 'You brought... friends? I have followers. It is not the same, is it.',
    beaten: 'He has gone very quiet. His cheeks are full.',
    look: { sky: '#47408f', deep: '#0d0a26', glow: '#8fe8dc' } },
  { id: 'rinse', name: 'Rinse and Spit', health: 1, pace: 1.12, rinse: [46, 70], hold: 1.7,
    rule: 'When his mouth opens, dose it. When it is full, hold to make him spit.',
    says: 'Mmf. Mm-mmf MMF. Mmf.',
    beaten: 'In hindsight, the font was small.',
    look: { sky: '#2fb8b0', deep: '#0e2145', glow: '#c8fff0' } },
];

// What he throws, phase by phase. `rest` is the pause after each one, `every`
// starts the next on the clock instead, whether or not the last has finished.
// Both go from the first number to the second as he wears down.
export const ATTACKS = {
  pitch: { mix: ['word', 'round', 'avo', 'word', 'eggs'], rest: [1.9, 1.1], strays: 9 },
  terms: { mix: ['print', 'print', 'corridor', 'print', 'notes'], rest: [0.9, 0.3] },
  series: { mix: ['shops', 'eggs', 'round', 'tonic', 'word', 'bills'], every: [1.7, 1.2], strays: 2 },
  hand: { mix: ['word', 'tonic', 'bills', 'print', 'eggs', 'round'], every: [1.35, 0.95], strays: 8 },
  rinse: { mix: ['bills', 'word', 'avo', 'round'], every: [1, 0.75] },
};

export const WORDS = {
  pitch: ['SYNERGY', 'DETOX', 'ALIGN', 'GLOWING', 'ANCIENT', 'JOURNEY', 'WELLNESS', 'RADIANCE'],
  series: ['SCALE', 'GROWTH', 'EXPAND', 'FRANCHISE'],
  hand: ['ALONE', 'NOBODY', 'UNFOLLOW', 'TINY MAN', 'BY YOURSELF'],
  rinse: ['MMMF', 'GLUG', 'BLUB', 'MFFFF', 'GLOOP'],
};

// The contract. It scrolls past in order, so somebody can read it.
export const PRINT = `By standing below, the user agrees to these terms and to any terms that occur to us later. The user may feel worse before feeling better, or instead of feeling better. Better is a registered feeling. Results are not typical, and typical is not a result. The tonic is not a medicine, a food, a drink, or strictly speaking a liquid. Do not operate a brunch while seated at one. The word natural refers to the bottle's surroundings. The Founder is not a doctor but has stood near several. Refunds are given in tonic. Complaints are welcome between two and two. Groaning is a sign that it is working, or a sign. Side effects include effects. The bottom half of this label is available on request, and requests are not available. Any resemblance to a promise is a coincidence of wording. The user's shoes may be used in our advertising. Avocado is provided as is. This sentence is binding. So was the last one. `;
export const CLAUSES = ['VOID IF READ', 'MAY BE RETURNED', 'IN PLAIN ENGLISH', 'ASK A CHEMIST', 'NOT BINDING'];
export const KIND_WORDS = ['TAKE WITH FOOD', 'GET SOME REST', 'NO RUSH', 'WELL DONE']; // from the queue, outside phase two

// Phase four's quiet part: when each line comes up, and how many doses are left.
export const QUIET = [
  { at: 0.6, left: 11, text: 'He has eleven doses left. He is fine.' },
  { at: 2.8, left: 4, text: 'He has four doses left. He is fine.' },
  { at: 5, left: 0, text: 'He has no doses left.' },
];
export const STILL = ['He is fine.', 'He has a list of people he could call. It is laminated.', 'There is no line on the form for this.', 'Somebody in the queue says, “You can just ask, love.”'];
export const ASKING = '“I need a hand.”';

/** The people who turn up, in order. `id` matches the art and the story's allies. */
export const RIVALS = [
  { id: 'bulk', pet: 'possum', name: 'Dazza', says: 'Two for one, mate! TWO! FOR! ONE!', does: 'Double doses' },
  { id: 'wellness', pet: 'alpaca', name: 'Sage', says: 'This is a protective spit. It is ethically sourced.', does: 'Alpaca spit shield' },
  { id: 'heritage', pet: 'tortoise', name: 'Beryl', says: 'Barnaby. You are rushing.', does: 'Everything slows down' },
  { id: 'app', pet: 'guineapig', name: 'Zara', says: 'Your doses are nine seconds away. Eight. Rate me.', does: 'Doses find him' },
  { id: 'night', pet: 'frogmouth', name: 'Nigel', says: 'Shh. Everybody shh. It is very late.', does: 'The brunch falls asleep' },
  { id: 'franchise', pet: 'cassowary', name: 'Sterling', says: 'I have always wanted to throw money at something.', does: 'A wall of money' },
];
export const HELP = {
  between: 4.4, again: 5.5, cut: 1.7,
  barrage: 12, shield: 2, slow: 5, homing: 9, sleep: 1.6, wall: 5,
  sworn: 1.5, // how much more a sworn ally does
};

export const CROWD = ['shuffler', 'jogger', 'sunburnt', 'tradie'];
