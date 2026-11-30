import {
  blocks,
  circle,
  cutOut,
  dot,
  fig,
  figureOption as f,
  line,
  ngon,
  poly,
  square,
  textOption as t,
  transform,
  tri,
  windowOf,
} from './shapes.js';
import { defaultIrt } from '../services/scoring.js';
import { ROOT_CAUSE, STRATEGY } from './scenarios.js';

/**
 * Starter question bank: original items, at least one per question type and
 * render mode, so the whole flow can be exercised end to end. Number series
 * and logic have about three items per difficulty level; the visual
 * categories are still thin. Scenario questions live in scenarios.js.
 *
 * Authoring rule: every item must have exactly one defensible answer. If a
 * second reading of the rule leads to another option, fix the item.
 */

const LETTERS = 'abcdefgh';

function build({ key, category, difficulty, prompt, options }) {
  // Option ids are rotated by a hash of the key, so "a" isn't always correct
  // and ids stay stable across re-seeds (in-flight attempts reference them).
  const shift = [...key].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % options.length;
  const idAt = (i) => LETTERS[(i + shift) % options.length];
  return {
    key,
    category,
    difficulty,
    prompt,
    options: options.map((content, i) => ({ id: idAt(i), content })),
    answerId: idAt(0),
    irt: defaultIrt(difficulty, options.length),
  };
}

/* ------------------------------------------------------------ number series */

const series = (key, difficulty, body, answer, wrong) => ({
  key,
  category: 'series',
  difficulty,
  prompt: { kind: 'text', text: 'Which number replaces the question mark?', body },
  options: [t(answer), ...wrong.map(t)],
});

const SERIES = [
  // +3 each step
  series('series-add-3', 1, '2,  5,  8,  11,  ?,  17', 14, [12, 13, 15, 16]),
  // doubles each step
  series('series-double', 2, '3,  6,  12,  24,  ?,  96', 48, [36, 42, 60, 72]),
  // alternating +3, -2
  series('series-up3-down2', 3, '7,  10,  8,  11,  9,  12,  ?', 10, [8, 11, 13, 14]),
  // gaps double: +1, +2, +4, +8, +16
  series('series-gaps-double', 4, '2,  3,  5,  9,  17,  ?', 33, [25, 31, 34, 35]),
  // n squared times (n + 1)
  series('series-square-times-next', 5, '2,  12,  36,  80,  150,  ?', 252, [210, 232, 245, 294]),

  // +5 each step
  series('series-add-5', 1, '5,  10,  15,  20,  ?,  30', 25, [22, 24, 26, 35]),
  // -2 each step
  series('series-minus-2', 1, '20,  18,  16,  14,  ?,  10', 12, [8, 11, 13, 15]),
  // square numbers
  series('series-squares', 2, '1,  4,  9,  16,  ?,  36', 25, [20, 24, 27, 30]),
  // divided by 3 each step
  series('series-third', 2, '243,  81,  27,  9,  ?', 3, [1, 2, 6, 18]),
  // each number is the sum of the two before it
  series('series-sum-of-two', 3, '2,  3,  5,  8,  13,  ?', 21, [18, 19, 20, 23]),
  // gaps grow by one: +1, +2, +3, +4, +5
  series('series-growing-gaps', 3, '3,  4,  6,  9,  13,  ?', 18, [16, 17, 19, 20]),
  // two series interleaved: 2, 4, 6, 8 and 20, 17, 14, 11
  series('series-interleaved', 4, '2,  20,  4,  17,  6,  14,  8,  ?', 11, [10, 12, 13, 16]),
  // n times (n + 1): gaps of 4, 6, 8, 10, 12
  series('series-n-times-next', 4, '2,  6,  12,  20,  30,  ?', 42, [36, 40, 44, 56]),
  // n to the power n
  series('series-n-to-n', 5, '1,  4,  27,  256,  ?', 3125, [625, 1024, 2500, 3025]),
  // gaps are 1, 3, 7, 15, 31: each gap is double the last, plus one
  series('series-gaps-double-plus-one', 5, '1,  2,  5,  12,  27,  ?', 58, [48, 54, 56, 60]),
];

/* ------------------------------------------------------------ verbal logic */

const logic = (key, difficulty, text, body, answer, wrong) => ({
  key,
  category: 'logic',
  difficulty,
  prompt: body ? { kind: 'text', text, body } : { kind: 'text', text },
  options: [t(answer), ...wrong.map(t)],
});

const LOGIC = [
  logic('logic-analogy-glove', 1, 'Glove is to hand as sock is to ...', undefined, 'Foot', ['Shoe', 'Leg', 'Wool', 'Toe']),
  logic(
    'logic-order-race',
    2,
    'Who finished third?',
    'Four runners finished a race. Mia finished before Leo. Sam finished after Leo. Kai finished after Mia but before Leo.',
    'Leo',
    ['Mia', 'Kai', 'Sam', 'It cannot be known'],
  ),
  logic('logic-odd-material', 2, 'Which one does not belong with the others?', undefined, 'Granite', [
    'Copper',
    'Iron',
    'Silver',
    'Zinc',
  ]),
  logic(
    'logic-syllogism-glims',
    3,
    'Which statement must be true?',
    'All glims are tars. No tars are voxes.',
    'No glims are voxes',
    ['Some glims are voxes', 'All tars are glims', 'Some voxes are tars', 'All voxes are glims'],
  ),

  // the only vegetable among fruits
  logic('logic-odd-vegetable', 1, 'Which one does not belong with the others?', undefined, 'Carrot', [
    'Apple',
    'Banana',
    'Mango',
    'Grape',
  ]),
  logic('logic-analogy-hive', 1, 'Bird is to nest as bee is to ...', undefined, 'Hive', [
    'Honey',
    'Flower',
    'Wing',
    'Sting',
  ]),
  logic(
    'logic-clubs',
    2,
    'Which statement must be true?',
    'Every student in the art club is also in the music club. Riya is in the art club.',
    'Riya is in the music club',
    [
      'Riya is not in the music club',
      'Everyone in the music club is in the art club',
      'Riya is in the art club only',
      'It cannot be known',
    ],
  ),
  // Dev > Asha > Bela > Chitra
  logic(
    'logic-tallest',
    3,
    'Who is the tallest?',
    'Asha is taller than Bela. Chitra is shorter than Bela. Dev is taller than Asha.',
    'Dev',
    ['Asha', 'Bela', 'Chitra', 'It cannot be known'],
  ),
  // 21 = 3 x 7; the others are prime. All are odd and have two digits.
  logic('logic-odd-number', 3, 'Which number does not belong with the others?', undefined, '21', [
    '13',
    '17',
    '19',
    '23',
  ]),
  // every letter moves one place forward in the alphabet
  logic(
    'logic-letter-code',
    3,
    'In the same code, how is DOG written?',
    'In a certain code, CAT is written as DBU.',
    'EPH',
    ['EPG', 'CNF', 'EOH', 'DPH'],
  ),
  logic(
    'logic-match-rain',
    4,
    'Which conclusion follows?',
    'If it rains, the match is cancelled. The match was not cancelled.',
    'It did not rain',
    ['It rained', 'It may or may not have rained', 'The match was moved to another day', 'The match was cancelled later'],
  ),
  // P R Q S T: R sits next to P, and T cannot be next to Q, so T takes the end.
  logic(
    'logic-row-of-five',
    4,
    'Who sits immediately to the right of Q?',
    'Five friends sit in a row. P sits at the left end and Q in the middle. R sits next to P. T does not sit next to Q. The fifth friend is S.',
    'S',
    ['R', 'T', 'P', 'It cannot be known'],
  ),
  // chess -> cricket, and cricket rules out tennis, so a tennis player plays neither.
  logic(
    'logic-chess-cricket',
    4,
    'Which statement must be true?',
    'In one class, everyone who plays chess also plays cricket. Nobody who plays cricket plays tennis. Meera, who is in this class, plays tennis.',
    'Meera does not play chess',
    ['Meera plays chess', 'Meera plays cricket', 'Meera plays chess but not cricket', 'It cannot be known'],
  ),
  // Ali is not first, Bina is right behind Ali, Dia is fourth: Chen, Ali, Bina, Dia.
  logic(
    'logic-race-order',
    4,
    'Who finished second?',
    'Four runners finished a race. Ali was not first. Bina finished immediately after Ali. Chen finished before Ali. Dia finished last.',
    'Ali',
    ['Bina', 'Chen', 'Dia', 'It cannot be known'],
  ),
  // Prize in 1: labels 1 and 2 true. In 3: labels 2 and 3 true. In 2: only label 3 true.
  logic(
    'logic-three-boxes',
    5,
    'Where is the prize?',
    'One of three boxes holds a prize. Box 1 is labelled "The prize is in this box". Box 2 is labelled "The prize is not in this box". Box 3 is labelled "The prize is not in Box 1". Exactly one label is true.',
    'Box 2',
    ['Box 1', 'Box 3', 'It cannot be known'],
  ),
  // If C were truthful, A would be lying, making B truthful - but C said B lies. So C lies,
  // B (who says so) is truthful, and A (who says B lies) is lying.
  logic(
    'logic-who-lies',
    5,
    'Who is telling the truth?',
    'A says: "B is lying." B says: "C is lying." C says: "A and B are both lying." Each of them is either lying or telling the truth.',
    'Only B',
    ['Only A', 'Only C', 'A and C', 'B and C'],
  ),
  // The day after tomorrow is Saturday or Sunday, so today is Thursday or Friday.
  // Tomorrow is not Friday, so today is not Thursday.
  logic(
    'logic-which-day',
    4,
    'What day is it today?',
    'The day after tomorrow is Saturday or Sunday. Tomorrow is not Friday. Today is not Monday.',
    'Friday',
    ['Thursday', 'Saturday', 'Wednesday', 'It cannot be known'],
  ),
  // Only a vowel with an odd number behind it breaks the rule: check the vowel (A) and the odd number (7).
  logic(
    'logic-four-cards',
    5,
    'Which cards must be turned over to check the rule?',
    'Each of four cards has a letter on one side and a number on the other. The rule is: "If a card has a vowel on one side, it has an even number on the other." The cards show A, K, 4 and 7.',
    'A and 7',
    ['A and 4', 'A only', 'A, 4 and 7', 'All four'],
  ),
  // Asha is 36 and Bela 27. Nine years ago Asha was 27 and Bela was 18, and 36 is twice 18.
  logic(
    'logic-two-ages',
    5,
    'How old is Asha?',
    'Asha is twice as old as Bela was when Asha was as old as Bela is now. Their ages add up to 63.',
    '36',
    ['27', '30', '42', '45'],
  ),
];

/* ------------------------------------------------------------ pattern completion */

const CANVAS = { w: 300, h: 200 };

function pattern(key, difficulty, shapes, hole, wrong) {
  return {
    key,
    category: 'pattern',
    difficulty,
    prompt: {
      kind: 'pattern',
      text: 'Which piece completes the pattern?',
      figure: { ...CANVAS, shapes: cutOut(shapes, hole) },
      hole,
    },
    options: [f(windowOf(shapes, hole)), ...wrong.map(f)],
  };
}

const piece = (w, h, shapes) => ({ w, h, shapes });

function grid(count, make) {
  const out = [];
  for (let row = 0; row < count[1]; row++) for (let col = 0; col < count[0]; col++) out.push(make(col, row));
  return out;
}

// Square lattice of dots, 20 apart.
const dotLattice = grid([15, 10], (c, r) => dot(10 + c * 20, 10 + r * 20, 3.5));
const dotHole = { x: 180, y: 100, w: 80, h: 60 };

// Concentric rings around the middle of the canvas.
const rings = (step, count) =>
  Array.from({ length: count }, (_, i) => circle(150, 100, step * (i + 1) - 2, { sw: 2 }));
const ringHole = { x: 196, y: 110, w: 80, h: 60 };

// Diagonal stripes, `step` apart along the bottom edge. They rise to the right unless `falling`.
const stripes = (step, falling = false) =>
  Array.from({ length: Math.ceil(500 / step) + 1 }, (_, i) => {
    const x = -200 + i * step;
    return falling ? line(x, 0, x + 200, 200, 3) : line(x, 200, x + 200, 0, 3);
  });
const stripeHole = { x: 170, y: 90, w: 80, h: 60 };

// Checkerboard of solid squares. `odd` picks the other colouring.
const tile = (x, y, w, h) => ({ t: 'rect', x, y, w, h, fill: 'solid', sw: 0 });
const checker = (size, odd = 0) =>
  grid([Math.ceil(300 / size), Math.ceil(200 / size)], (c, r) =>
    (c + r) % 2 === odd ? tile(c * size, r * size, size, size) : null,
  ).filter(Boolean);
const checkerHole = { x: 180, y: 100, w: 80, h: 60 };

// Dots 20 apart, with every second row moved half a step sideways (like bricks in a wall).
const brickDots = (shiftOdd = true, radius = 3.5) =>
  grid([16, 10], (c, r) => dot(c * 20 + ((r % 2 === 1) === shiftOdd ? 0 : 10), 10 + r * 20, radius));
const brickHole = { x: 175, y: 100, w: 80, h: 60 };

// The dot lattice again, with big and small dots. `big(c, r)` says which are big.
const sizedDots = (big) => grid([15, 10], (c, r) => dot(10 + c * 20, 10 + r * 20, big(c, r) ? 6 : 2.5));

const PATTERN = [
  pattern('pattern-dot-lattice', 1, dotLattice, dotHole, [
    // twice as dense
    piece(80, 60, grid([8, 6], (c, r) => dot(5 + c * 10, 5 + r * 10, 2.5))),
    // every other row shifted sideways
    piece(80, 60, grid([4, 3], (c, r) => dot((r % 2 ? 20 : 10) + c * 20, 10 + r * 20, 3.5)).filter((s) => s.t !== 'circle' || s.cx < 80)),
    // right spacing, dots too large
    piece(80, 60, grid([4, 3], (c, r) => dot(10 + c * 20, 10 + r * 20, 6.5))),
    // lines instead of dots
    piece(80, 60, [
      ...[10, 30, 50, 70].map((x) => line(x, 0, x, 60, 2)),
      ...[10, 30, 50].map((y) => line(0, y, 80, y, 2)),
    ]),
    // too sparse
    piece(80, 60, grid([3, 2], (c, r) => dot(13.33 + c * 26.67, 15 + r * 30, 3.5))),
  ]),
  pattern('pattern-rings', 2, rings(14, 14), ringHole, [
    // same rings seen from the other side of the centre
    windowOf(rings(14, 14), { ...ringHole, x: CANVAS.w - ringHole.x - ringHole.w }),
    windowOf(rings(14, 14), { ...ringHole, y: CANVAS.h - ringHole.y - ringHole.h }),
    // rings packed twice as tightly
    windowOf(rings(7, 28), ringHole),
    // the centre of the pattern
    windowOf(rings(14, 14), { ...ringHole, x: 110, y: 70 }),
    // straight lines at the right spacing
    piece(80, 60, Array.from({ length: 12 }, (_, i) => line(-70 + i * 20, 70, i * 20, -10, 2))),
  ]),
  pattern('pattern-diagonal-stripes', 1, stripes(24), stripeHole, [
    // sloping the other way
    windowOf(stripes(24, true), stripeHole),
    // twice as dense
    windowOf(stripes(12), stripeHole),
    // twice as far apart
    windowOf(stripes(48), stripeHole),
    // upright
    piece(80, 60, [10, 30, 50, 70].map((x) => line(x, 0, x, 60, 3))),
    // lying flat
    piece(80, 60, [10, 30, 50].map((y) => line(0, y, 80, y, 3))),
  ]),
  pattern('pattern-checkerboard', 2, checker(20), checkerHole, [
    // black and white swapped
    windowOf(checker(20, 1), checkerHole),
    // squares half the size
    windowOf(checker(10), checkerHole),
    // squares twice the size
    windowOf(checker(40), checkerHole),
    // upright bars
    piece(80, 60, [0, 40].map((x) => tile(x, 0, 20, 60))),
    // flat bars
    piece(80, 60, [0, 40].map((y) => tile(0, y, 80, 20))),
  ]),
  pattern('pattern-brick-dots', 3, brickDots(), brickHole, [
    // the other rows moved sideways
    windowOf(brickDots(false), brickHole),
    // no rows moved: a square lattice
    windowOf(dotLattice, brickHole),
    // right arrangement, dots too large
    windowOf(brickDots(true, 6.5), brickHole),
    // twice as dense
    piece(80, 60, grid([9, 6], (c, r) => dot(c * 10 + (r % 2 ? 0 : 5), 5 + r * 10, 2.5))),
    // too sparse
    piece(80, 60, grid([3, 2], (c, r) => dot(13.33 + c * 26.67 + (r % 2 ? 13.33 : 0), 15 + r * 30, 3.5)).filter((s) => s.cx < 80)),
  ]),
  // Big and small dots alternate like the squares of a chessboard.
  pattern('pattern-big-small-dots', 4, sizedDots((c, r) => (c + r) % 2 === 0), dotHole, [
    // big and small swapped
    windowOf(sizedDots((c, r) => (c + r) % 2 === 1), dotHole),
    // alternating by column only
    windowOf(sizedDots((c) => c % 2 === 0), dotHole),
    // alternating by row only
    windowOf(sizedDots((_, r) => r % 2 === 0), dotHole),
    // all small
    windowOf(sizedDots(() => false), dotHole),
    // all big
    windowOf(sizedDots(() => true), dotHole),
  ]),
];

/* ------------------------------------------------------------ matrices */

const matrix = (key, difficulty, cols, cells, options) => ({
  key,
  category: 'matrix',
  difficulty,
  prompt: { kind: 'matrix', text: 'Which figure belongs in the empty box?', cols, cells },
  options,
});

// Two figures with no mirror symmetry, so "turned" and "flipped" can't be confused.
const hook = [poly([[36, 20], [36, 76], [66, 76]], { sw: 5 }), dot(66, 76, 7)];
const pennant = [line(40, 84, 40, 18, 4), poly([[40, 18], [74, 30], [40, 42]], { closed: true, fill: 'solid' })];
const turned = (shapes, rot, flip = false) => fig(...transform(shapes, { rot, flip }));

// 1, 2 or 3 copies of a shape in a row.

const circles = (cx, cy, fill) => circle(cx, cy, 11, { fill });
const squares = (cx, cy, fill) => square(cx, cy, 10, { fill });
const triangles = (cx, cy, fill) => tri(cx, cy + 3, 13, { fill });
const row = (make, count, fill) => {
  const xs = { 1: [50], 2: [36, 64], 3: [22, 50, 78], 4: [14, 38, 62, 86] }[count];
  return fig(...xs.map((x) => make(x, 50, fill)));
};

// Strokes that can be switched on or off inside a cell.
const STROKES = {
  top: line(24, 24, 76, 24, 4),
  bottom: line(24, 76, 76, 76, 4),
  left: line(24, 24, 24, 76, 4),
  right: line(76, 24, 76, 76, 4),
  slash: line(24, 24, 76, 76, 4),
  dot: dot(50, 50, 7),
};
const strokes = (...names) => fig(...names.map((n) => STROKES[n]));

// A third figure with no mirror symmetry: a pin with a side arm.
const pin = [line(50, 22, 50, 80, 4), dot(50, 22, 7), line(50, 52, 72, 52, 4)];

// Regular polygon with `n` sides.
const gon = (n, fill) => fig(ngon(n, 50, n === 3 ? 56 : 50, 30, { fill }));

// An outline with a small mark inside it.
const OUTLINES = {
  circle: [circle(50, 50, 32)],
  square: [square(50, 50, 29)],
  triangle: [tri(50, 58, 38)],
};
const marks = (cy) => ({
  dot: [dot(50, cy, 7)],
  cross: [line(43, cy - 7, 57, cy + 7, 4), line(57, cy - 7, 43, cy + 7, 4)],
  ring: [circle(50, cy, 8)],
});
const marked = (outline, mark) => fig(...OUTLINES[outline], ...marks(outline === 'triangle' ? 60 : 50)[mark]);

const MATRIX = [
  // Left to right: the outline gets filled in.
  matrix(
    'matrix-fill-in',
    1,
    2,
    [fig(circle(50, 50, 26)), fig(circle(50, 50, 26, { fill: 'solid' })), fig(tri(50, 56, 32)), null],
    [
      f(fig(tri(50, 56, 32, { fill: 'solid' }))),
      f(fig(tri(50, 56, 32))),
      f(fig(tri(50, 56, 32, { fill: 'tint' }))),
      f(fig(circle(50, 50, 26, { fill: 'solid' }))),
      f(fig(square(50, 50, 24, { fill: 'solid' }))),
      f(fig(circle(50, 50, 26))),
    ],
  ),
  // Left to right: a quarter turn clockwise.
  matrix(
    'matrix-quarter-turn',
    2,
    2,
    [turned(hook, 0), turned(hook, 90), turned(pennant, 0), null],
    [
      f(turned(pennant, 90)),
      f(turned(pennant, 270)),
      f(turned(pennant, 180)),
      f(turned(pennant, 0)),
      f(turned(pennant, 90, true)),
      f(turned(pennant, 270, true)),
    ],
  ),
  // Rows: shape. Columns: count. Shading: each appears once per row and column.
  matrix(
    'matrix-shape-count-shade',
    3,
    3,
    [
      row(circles, 1, 'none'), row(circles, 2, 'tint'), row(circles, 3, 'solid'),
      row(squares, 1, 'tint'), row(squares, 2, 'solid'), row(squares, 3, 'none'),
      row(triangles, 1, 'solid'), row(triangles, 2, 'none'), null,
    ],
    [
      f(row(triangles, 3, 'tint')),
      f(row(triangles, 3, 'solid')),
      f(row(triangles, 3, 'none')),
      f(row(triangles, 2, 'tint')),
      f(row(squares, 3, 'tint')),
      f(row(triangles, 4, 'tint')),
    ],
  ),
  // Third column = first two overlaid, with anything they share removed.
  matrix(
    'matrix-overlay-cancel',
    4,
    3,
    [
      strokes('top', 'left'), strokes('left', 'bottom'), strokes('top', 'bottom'),
      strokes('right', 'slash'), strokes('slash', 'dot'), strokes('right', 'dot'),
      strokes('top', 'right', 'dot'), strokes('right', 'bottom'), null,
    ],
    [
      f(strokes('top', 'dot', 'bottom')),
      f(strokes('top', 'right', 'dot', 'bottom')),
      f(strokes('right')),
      f(strokes('top', 'bottom')),
      f(strokes('top', 'right', 'dot')),
      f(strokes('left', 'dot', 'bottom')),
    ],
  ),
  // Left to right: the same shape, larger.
  matrix(
    'matrix-small-to-large',
    1,
    2,
    [fig(circle(50, 50, 12)), fig(circle(50, 50, 32)), fig(square(50, 50, 11)), null],
    [
      f(fig(square(50, 50, 30))),
      f(fig(square(50, 50, 11))),
      f(fig(circle(50, 50, 32))),
      f(fig(circle(50, 50, 12))),
      f(fig(tri(50, 56, 34))),
      f(fig(square(50, 50, 30, { fill: 'solid' }))),
    ],
  ),
  // Rows: shape. Columns: one, two, three of them.
  matrix(
    'matrix-count-up',
    2,
    3,
    [
      row(circles, 1, 'none'), row(circles, 2, 'none'), row(circles, 3, 'none'),
      row(squares, 1, 'none'), row(squares, 2, 'none'), row(squares, 3, 'none'),
      row(triangles, 1, 'none'), row(triangles, 2, 'none'), null,
    ],
    [
      f(row(triangles, 3, 'none')),
      f(row(triangles, 2, 'none')),
      f(row(triangles, 4, 'none')),
      f(row(squares, 3, 'none')),
      f(row(circles, 3, 'none')),
      f(row(triangles, 3, 'solid')),
    ],
  ),
  // Left to right: the mirror image.
  matrix(
    'matrix-mirror',
    2,
    2,
    [turned(hook, 0), turned(hook, 0, true), turned(pennant, 0), null],
    [
      f(turned(pennant, 0, true)),
      f(turned(pennant, 0)),
      f(turned(pennant, 180)),
      f(turned(pennant, 90)),
      f(turned(pennant, 180, true)),
      f(turned(pennant, 270, true)),
    ],
  ),
  // Third column = the first two laid on top of each other.
  matrix(
    'matrix-overlay-add',
    3,
    3,
    [
      strokes('top'), strokes('left'), strokes('top', 'left'),
      strokes('bottom'), strokes('slash'), strokes('bottom', 'slash'),
      strokes('right'), strokes('dot'), null,
    ],
    [
      f(strokes('right', 'dot')),
      f(strokes('right')),
      f(strokes('dot')),
      f(strokes('left', 'dot')),
      f(strokes('top', 'right', 'dot')),
      f(strokes('right', 'slash')),
    ],
  ),
  // Columns: three, four, five sides. Rows: empty, shaded, solid.
  matrix(
    'matrix-sides-and-shade',
    3,
    3,
    [
      gon(3, 'none'), gon(4, 'none'), gon(5, 'none'),
      gon(3, 'tint'), gon(4, 'tint'), gon(5, 'tint'),
      gon(3, 'solid'), gon(4, 'solid'), null,
    ],
    [
      f(gon(5, 'solid')),
      f(gon(5, 'tint')),
      f(gon(5, 'none')),
      f(gon(6, 'solid')),
      f(gon(4, 'solid')),
      f(gon(3, 'solid')),
    ],
  ),
  // Each row: a quarter turn clockwise at every step.
  matrix(
    'matrix-turning-rows',
    3,
    3,
    [
      turned(hook, 0), turned(hook, 90), turned(hook, 180),
      turned(pennant, 0), turned(pennant, 90), turned(pennant, 180),
      turned(pin, 0), turned(pin, 90), null,
    ],
    [
      f(turned(pin, 180)),
      f(turned(pin, 270)),
      f(turned(pin, 0)),
      f(turned(pin, 90)),
      f(turned(pin, 180, true)),
      f(turned(pennant, 180)),
    ],
  ),
  // Third column = first minus second: 4 - 1 = 3, 3 - 2 = 1, 4 - 2 = 2.
  matrix(
    'matrix-count-subtract',
    4,
    3,
    [
      row(circles, 4, 'none'), row(circles, 1, 'none'), row(circles, 3, 'none'),
      row(squares, 3, 'none'), row(squares, 2, 'none'), row(squares, 1, 'none'),
      row(triangles, 4, 'none'), row(triangles, 2, 'none'), null,
    ],
    [
      f(row(triangles, 2, 'none')),
      f(row(triangles, 1, 'none')),
      f(row(triangles, 3, 'none')),
      f(row(triangles, 4, 'none')),
      f(row(squares, 2, 'none')),
      f(row(circles, 2, 'none')),
    ],
  ),
  // Two rules at once: every outline, and every mark, appears once in each row and each column.
  matrix(
    'matrix-outline-and-mark',
    5,
    3,
    [
      marked('circle', 'dot'), marked('square', 'cross'), marked('triangle', 'ring'),
      marked('square', 'ring'), marked('triangle', 'dot'), marked('circle', 'cross'),
      marked('triangle', 'cross'), marked('circle', 'ring'), null,
    ],
    [
      f(marked('square', 'dot')),
      f(marked('square', 'cross')),
      f(marked('square', 'ring')),
      f(marked('circle', 'dot')),
      f(marked('triangle', 'dot')),
      f(marked('circle', 'cross')),
    ],
  ),
];

/* ------------------------------------------------------------ spatial */

const L_SHAPE = [[0, 0], [0, 1], [0, 2], [1, 2]];
const F_SHAPE = [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]];
const S_SHAPE = [[1, 0], [2, 0], [1, 1], [0, 2], [1, 2]];
// Four squares.
const J_SHAPE = [[1, 0], [1, 1], [1, 2], [0, 2]];
const T_SHAPE = [[0, 0], [1, 0], [2, 0], [1, 1]];
const O_SHAPE = [[0, 0], [1, 0], [0, 1], [1, 1]];
const I_SHAPE = [[0, 0], [0, 1], [0, 2], [0, 3]];
const Z_SHAPE = [[0, 0], [1, 0], [1, 1], [2, 1]];
// Five squares, none of them the same as its own mirror image.
const P_SHAPE = [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]];
const N_SHAPE = [[0, 0], [0, 1], [1, 1], [1, 2], [1, 3]];
const Y_SHAPE = [[1, 0], [0, 1], [1, 1], [1, 2], [1, 3]];

const SPATIAL = [
  {
    key: 'spatial-odd-turn',
    category: 'spatial',
    difficulty: 2,
    prompt: { kind: 'text', text: 'Four of these are the same shape, only turned. Which one is different?' },
    options: [
      f(blocks(L_SHAPE, { rot: 1, flip: true })),
      f(blocks(L_SHAPE, { rot: 0 })),
      f(blocks(L_SHAPE, { rot: 1 })),
      f(blocks(L_SHAPE, { rot: 2 })),
      f(blocks(L_SHAPE, { rot: 3 })),
    ],
  },
  {
    key: 'spatial-turned-not-flipped',
    category: 'spatial',
    difficulty: 3,
    prompt: {
      kind: 'figure',
      text: 'Which option is this exact shape, turned but not flipped over?',
      figure: blocks(F_SHAPE),
    },
    options: [
      f(blocks(F_SHAPE, { rot: 3 })),
      f(blocks(F_SHAPE, { rot: 0, flip: true })),
      f(blocks(F_SHAPE, { rot: 1, flip: true })),
      f(blocks(F_SHAPE, { rot: 2, flip: true })),
      f(blocks(F_SHAPE, { rot: 3, flip: true })),
      f(blocks(S_SHAPE, { rot: 1 })),
    ],
  },
  {
    key: 'spatial-same-shape',
    category: 'spatial',
    difficulty: 1,
    prompt: { kind: 'figure', text: 'Which option is this exact shape, only turned?', figure: blocks(L_SHAPE) },
    options: [
      f(blocks(L_SHAPE, { rot: 1 })),
      f(blocks(T_SHAPE)),
      f(blocks(O_SHAPE)),
      f(blocks(I_SHAPE, { rot: 1 })),
      f(blocks(Z_SHAPE)),
    ],
  },
  {
    key: 'spatial-odd-turn-p',
    category: 'spatial',
    difficulty: 3,
    prompt: { kind: 'text', text: 'Four of these are the same shape, only turned. Which one is different?' },
    options: [
      f(blocks(P_SHAPE, { rot: 2, flip: true })),
      f(blocks(P_SHAPE, { rot: 0 })),
      f(blocks(P_SHAPE, { rot: 1 })),
      f(blocks(P_SHAPE, { rot: 2 })),
      f(blocks(P_SHAPE, { rot: 3 })),
    ],
  },
  {
    key: 'spatial-turned-not-flipped-n',
    category: 'spatial',
    difficulty: 3,
    prompt: {
      kind: 'figure',
      text: 'Which option is this exact shape, turned but not flipped over?',
      figure: blocks(N_SHAPE),
    },
    options: [
      f(blocks(N_SHAPE, { rot: 1 })),
      f(blocks(N_SHAPE, { rot: 0, flip: true })),
      f(blocks(N_SHAPE, { rot: 1, flip: true })),
      f(blocks(N_SHAPE, { rot: 2, flip: true })),
      f(blocks(N_SHAPE, { rot: 3, flip: true })),
      f(blocks(Y_SHAPE, { rot: 1 })),
    ],
  },
  {
    key: 'spatial-odd-turn-f',
    category: 'spatial',
    difficulty: 4,
    prompt: { kind: 'text', text: 'Four of these are the same shape, only turned. Which one is different?' },
    options: [
      f(blocks(F_SHAPE, { rot: 1, flip: true })),
      f(blocks(F_SHAPE, { rot: 0 })),
      f(blocks(F_SHAPE, { rot: 1 })),
      f(blocks(F_SHAPE, { rot: 2 })),
      f(blocks(F_SHAPE, { rot: 3 })),
    ],
  },
  // The gap is a J: the mirror image of the L. Only the J fits without being flipped over.
  {
    key: 'spatial-fill-the-gap',
    category: 'spatial',
    difficulty: 4,
    prompt: {
      kind: 'figure',
      text: 'Which piece fills the gap to complete the square? Pieces may be turned, but not flipped over.',
      figure: {
        w: 100,
        h: 100,
        shapes: [
          ...[[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]].map(([x, y]) => ({
            t: 'rect',
            x: 20 + x * 20,
            y: 20 + y * 20,
            w: 20,
            h: 20,
            fill: 'tint',
            sw: 2.5,
          })),
          { t: 'rect', x: 20, y: 20, w: 60, h: 60, sw: 1.5 },
        ],
      },
    },
    options: [
      f(blocks(J_SHAPE, { rot: 1 })),
      f(blocks(L_SHAPE, { rot: 1 })),
      f(blocks(T_SHAPE)),
      f(blocks(Z_SHAPE)),
      f(blocks(O_SHAPE)),
      f(blocks(I_SHAPE)),
    ],
  },
  {
    key: 'spatial-mirror-turned',
    category: 'spatial',
    difficulty: 5,
    prompt: {
      kind: 'figure',
      text: 'Which option is the mirror image of this shape, turned?',
      figure: blocks(Y_SHAPE),
    },
    options: [
      f(blocks(Y_SHAPE, { rot: 1, flip: true })),
      f(blocks(Y_SHAPE, { rot: 1 })),
      f(blocks(Y_SHAPE, { rot: 2 })),
      f(blocks(Y_SHAPE, { rot: 3 })),
      f(blocks(N_SHAPE, { rot: 1, flip: true })),
      f(blocks(P_SHAPE, { rot: 1, flip: true })),
    ],
  },
];

export const SEED_QUESTIONS = [
  ...PATTERN,
  ...MATRIX,
  ...SERIES,
  ...SPATIAL,
  ...LOGIC,
  ...STRATEGY,
  ...ROOT_CAUSE,
].map(build);
