import { cryptoRng, pick, shuffle } from '../lib/random.js';

/**
 * Memory tasks are generated, not stored in the bank: every attempt gets its
 * own words, digits and letters. A task has two halves: `show` goes to the
 * memorize step, `ask` to the recall step (question, options, position of the
 * right option, and the scoring parameters).
 *
 *   wordTask      one word, asked about much later among its look-alikes
 *   sequenceTask  digits or letters on screen for a few seconds
 *   listTask      a short list of words on screen for a few seconds
 */

/**
 * Words that look and sound alike, so recognising the right one takes real
 * recall. No word appears in two sets. There are enough sets for the longest
 * quiz to give every memory task words of its own.
 */
export const WORD_SETS = [
  ['Lantern', 'Lattice', 'Ladder', 'Lagoon', 'Laurel'],
  ['Compass', 'Canvas', 'Candle', 'Cactus', 'Castle'],
  ['Harbor', 'Hammer', 'Hollow', 'Harvest', 'Helmet'],
  ['Marble', 'Meadow', 'Magnet', 'Mirror', 'Mantle'],
  ['Pebble', 'Pillar', 'Planet', 'Pocket', 'Parcel'],
  ['Signal', 'Silver', 'Saddle', 'Spiral', 'Summit'],
  ['Thunder', 'Timber', 'Tunnel', 'Temple', 'Ticket'],
  ['Garnet', 'Garden', 'Gallery', 'Gravel', 'Glacier'],
  ['Basket', 'Beacon', 'Button', 'Bridge', 'Barrel'],
  ['Dragon', 'Desert', 'Dinner', 'Dollar', 'Dancer'],
  ['Falcon', 'Forest', 'Feather', 'Finger', 'Fabric'],
  ['Rocket', 'Ribbon', 'Riddle', 'Record', 'Rabbit'],
  ['Velvet', 'Valley', 'Violin', 'Vessel', 'Village'],
  ['Window', 'Winter', 'Wizard', 'Walnut', 'Whistle'],
  ['Needle', 'Napkin', 'Nectar', 'Number', 'Nature'],
  ['Orange', 'Orchid', 'Oyster', 'Outfit', 'Object'],
  ['Anchor', 'Animal', 'Autumn', 'Artist', 'Advice'],
  ['Copper', 'Cotton', 'Corner', 'Coffee', 'Collar'],
  ['Engine', 'Eleven', 'Empire', 'Effort', 'Escape'],
  ['Hunter', 'Humble', 'Hurdle', 'Hungry', 'Humour'],
  ['Jacket', 'Jungle', 'Jigsaw', 'Jersey', 'Junior'],
  ['Kettle', 'Kitten', 'Kernel', 'Kennel', 'Keeper'],
  ['Monkey', 'Motion', 'Moment', 'Modern', 'Mother'],
  ['Pencil', 'Pepper', 'Period', 'Pedal', 'Penguin'],
  ['Stable', 'Staple', 'Statue', 'Starch', 'Stream'],
  ['Tablet', 'Tailor', 'Talent', 'Target', 'Tavern'],
  ['Bottle', 'Borrow', 'Bother', 'Border', 'Bounce'],
  ['Lemon', 'Level', 'Lever', 'Legend', 'Lesson'],
];

const DIGITS = [...'0123456789'];
/** Consonants only, so a sequence never spells a word. */
const LETTERS = [...'BCDFGHJKLMNPQRSTVWXZ'];

/** Sequence length and time on screen, by difficulty level. */
const SEQUENCE_SPEC = {
  1: { length: 4, showMs: 5000 },
  2: { length: 5, showMs: 5000 },
  3: { length: 6, showMs: 6000 },
  4: { length: 7, showMs: 6000 },
  5: { length: 8, showMs: 7000 },
};

/** How a sequence is asked about, by difficulty level. */
const SEQUENCE_FORMS = {
  1: ['position'],
  2: ['position', 'missing'],
  3: ['position', 'missing', 'sequence'],
  4: ['missing', 'sequence', 'reverse'],
  5: ['sequence', 'reverse'],
};

/** Words in a list and time on screen, by difficulty level. */
const LIST_SPEC = {
  1: { length: 3, showMs: 5000 },
  2: { length: 3, showMs: 4000 },
  3: { length: 4, showMs: 6000 },
  4: { length: 5, showMs: 7000 },
  5: { length: 6, showMs: 8000 },
};

/** Same scale as the bank: level 3 is an average item. */
const irt = (level, optionCount) => ({
  a: 1,
  b: (level - 3) * 0.9,
  c: Math.round((1 / optionCount) * 1000) / 1000,
});

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
const spaced = (items) => items.join(' ');

function ask(text, right, wrong, level, rng) {
  const options = shuffle([right, ...wrong], rng);
  return { text, options, answer: options.indexOf(right), irt: irt(level, options.length) };
}

/** `count` word sets in random order, those not yet used in this attempt first. */
function pickSets(usedWords, count, rng) {
  const used = (set) => set.some((w) => usedWords.includes(w));
  const sets = shuffle(WORD_SETS, rng);
  return [...sets.filter((set) => !used(set)), ...sets.filter(used)].slice(0, count);
}

/** One word to remember; the wrong options are its look-alikes. */
export function wordTask(usedWords = [], rng = cryptoRng) {
  const [set] = pickSets(usedWords, 1, rng);
  const word = pick(set, rng);
  return {
    show: { word },
    ask: ask(
      'Which of these words were you asked to memorize?',
      word,
      set.filter((w) => w !== word),
      2,
      rng,
    ),
  };
}

/** A sequence of different digits or letters, shown for a few seconds. */
export function sequenceTask(level, rng = cryptoRng) {
  const { length, showMs } = SEQUENCE_SPEC[level] ?? SEQUENCE_SPEC[3];
  const symbols = rng(3) === 0 ? 'letters' : 'digits';
  const noun = symbols === 'letters' ? 'letter' : 'digit';
  const pool = shuffle(symbols === 'letters' ? LETTERS : DIGITS, rng);
  const items = pool.slice(0, length);
  const unused = pool.slice(length);
  const form = pick(SEQUENCE_FORMS[level] ?? SEQUENCE_FORMS[3], rng);
  const show = { symbols, items, showMs };

  if (form === 'position') {
    const index = rng(length);
    const others = shuffle(items.filter((_, k) => k !== index), rng).slice(0, 2);
    return {
      show,
      ask: ask(`What was the ${ORDINALS[index]} ${noun}?`, items[index], [...others, ...unused.slice(0, 2)], level, rng),
    };
  }

  if (form === 'missing') {
    return {
      show,
      ask: ask(`Which ${noun} was not in the sequence?`, unused[0], shuffle(items, rng).slice(0, 4), level, rng),
    };
  }

  // Near misses: two neighbours swapped, one item replaced, the two ends swapped.
  const swapped = (list, i) => list.map((d, k) => (k === i ? list[i + 1] : k === i + 1 ? list[i] : d));
  const replaced = (list, i) => list.map((d, k) => (k === i ? unused[0] : d));
  const ends = (list) => [list.at(-1), ...list.slice(1, -1), list[0]];
  const at = 1 + rng(length - 2); // never an end, so `ends` always gives a different sequence

  const target = form === 'reverse' ? [...items].reverse() : items;
  const wrong = [swapped(target, at - 1), replaced(target, at), form === 'reverse' ? items : ends(target)];
  return {
    show,
    ask: ask(
      form === 'reverse' ? 'Which shows the sequence in reverse order?' : 'Which sequence did you see?',
      spaced(target),
      wrong.map(spaced),
      level,
      rng,
    ),
  };
}

/**
 * A short list of words, shown for a few seconds. Each word comes from a
 * different set, and the wrong options are look-alikes from those same sets.
 */
export function listTask(level, usedWords = [], rng = cryptoRng) {
  const { length, showMs } = LIST_SPEC[level] ?? LIST_SPEC[3];
  const sets = pickSets(usedWords, length, rng);
  const words = sets.map((set) => pick(set, rng));
  const lookalikes = (i) => shuffle(sets[i].filter((w) => w !== words[i]), rng);
  const show = { words, showMs };

  // Easier: recognise a word that was there. Harder: spot the one that was not.
  const form = level <= 2 ? 'present' : level >= 4 ? 'absent' : pick(['present', 'absent'], rng);
  if (form === 'present') {
    return {
      show,
      ask: ask(
        'Which of these words was in the list?',
        words[0],
        [...lookalikes(0).slice(0, 2), ...lookalikes(1).slice(0, 2)],
        level,
        rng,
      ),
    };
  }
  return {
    show,
    ask: ask('Which of these words was not in the list?', lookalikes(0)[0], shuffle(words, rng).slice(0, 3), level, rng),
  };
}
