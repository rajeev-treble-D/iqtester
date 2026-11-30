/**
 * The forms edit a "draft": everything as text, the way it sits in the inputs.
 * This file turns a stored question or statement into a draft, and a draft
 * into the request the server expects, noting what is still missing.
 */

let counter = 0;
/** A name for an option row that stays the same while the row is edited or moved. */
const uid = () => `row-${++counter}`;

/* ------------------------------------------------------------ figures as text */

/** A figure as JSON, one shape per line - compact enough to read and edit by hand. */
export function figureText(figure) {
  const { shapes = [], ...frame } = figure;
  const head = Object.entries(frame).map(([name, value]) => `"${name}": ${JSON.stringify(value)}`);
  const lines = shapes.map((shape) => `    ${JSON.stringify(shape)}`);
  return `{\n  ${[...head, '"shapes": ['].join(', ')}\n${lines.join(',\n')}\n  ]\n}`;
}

const cellsText = (cells) => `[\n${cells.map((cell) => (cell ? figureText(cell) : 'null')).join(',\n')}\n]`;

const circle = { t: 'circle', cx: 50, cy: 50, r: 30 };
const square = { t: 'rect', x: 22, y: 22, w: 56, h: 56 };
const figure = (...shapes) => ({ w: 100, h: 100, shapes });

/** Something to start from, so a new figure question shows a drawing straight away. */
const STARTER = {
  figure: figureText(figure(circle)),
  cells: cellsText([figure(circle), figure(square), figure({ ...circle, fill: 'solid' }), null]),
  pattern: figureText({
    w: 200,
    h: 120,
    shapes: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => ({ t: 'line', x1: i * 20 + 10, y1: 0, x2: i * 20 + 10, y2: 120 })),
  }),
  hole: '{ "x": 120, "y": 60, "w": 60, "h": 40 }',
};

function readJson(source) {
  try {
    return { value: JSON.parse(source) };
  } catch (err) {
    return { error: `This is not valid JSON yet (${err.message}).` };
  }
}

/* ------------------------------------------------------------ questions */

export const PROMPT_KINDS = [
  { id: 'text', label: 'Text only' },
  { id: 'figure', label: 'One figure' },
  { id: 'matrix', label: 'Grid of figures, one missing' },
  { id: 'pattern', label: 'Pattern with a piece cut out' },
];

const optionRow = (kind, content, id) => ({
  uid: uid(),
  id,
  kind,
  text: content?.kind === 'text' ? content.text : '',
  figure: content?.kind === 'figure' ? figureText(content.figure) : STARTER.figure,
});

export const newOption = (kind) => optionRow(kind);

/** A draft for a new question in this category. `promptKind` is what its questions usually look like. */
export function blankQuestion(category, promptKind) {
  const kind = promptKind === 'text' ? 'text' : 'figure';
  const options = [0, 1, 2, 3].map(() => optionRow(kind));
  return {
    category,
    difficulty: 3,
    status: 'active',
    kind: promptKind,
    text: '',
    body: '',
    figure: promptKind === 'pattern' ? STARTER.pattern : STARTER.figure,
    cols: '2',
    cells: STARTER.cells,
    hole: STARTER.hole,
    options,
    answer: null,
  };
}

/** A draft of a stored question. */
export function questionDraft(question) {
  const { prompt } = question;
  const options = question.options.map((o) => optionRow(o.content.kind, o.content, o.id));
  return {
    category: question.category,
    difficulty: question.difficulty,
    // A deleted question that is saved again comes back hidden, to be looked over first.
    status: question.status === 'active' ? 'active' : 'draft',
    kind: prompt.kind,
    text: prompt.text,
    body: prompt.body ?? '',
    figure: prompt.figure ? figureText(prompt.figure) : STARTER.figure,
    cols: String(prompt.cols ?? 2),
    cells: prompt.cells ? cellsText(prompt.cells) : STARTER.cells,
    hole: prompt.hole ? JSON.stringify(prompt.hole) : STARTER.hole,
    options,
    answer: options.find((o) => o.id === question.answerId)?.uid ?? null,
  };
}

/**
 * What a draft amounts to: the request to send, and `errors` by field for
 * whatever stops it from being sent. Fields are text, body, figure, cols,
 * cells, hole, options, answer and one per option row (its uid).
 *
 * `request.prompt` and the option contents are filled in as far as they can
 * be read, which is what the live preview draws.
 */
export function readQuestion(draft) {
  const errors = {};
  const json = (field, source = draft[field]) => {
    const { value, error } = readJson(source);
    if (error) errors[field] = error;
    return value;
  };

  const text = draft.text.trim();
  if (!text) errors.text = 'Write the question.';

  let prompt;
  if (draft.kind === 'text') {
    const body = draft.body.trim();
    prompt = body ? { kind: 'text', text, body } : { kind: 'text', text };
  } else if (draft.kind === 'figure') {
    prompt = { kind: 'figure', text, figure: json('figure') };
  } else if (draft.kind === 'matrix') {
    const cols = Number(draft.cols);
    if (!Number.isInteger(cols) || cols < 2 || cols > 6) errors.cols = 'A whole number from 2 to 6.';
    const cells = json('cells');
    if (cells !== undefined && !Array.isArray(cells)) errors.cells = 'This has to be a list: [ figure, figure, null, ... ].';
    prompt = { kind: 'matrix', text, cols, cells };
  } else {
    prompt = { kind: 'pattern', text, figure: json('figure'), hole: json('hole') };
  }

  const options = draft.options.map((row) => {
    if (row.kind === 'figure') {
      const { value, error } = readJson(row.figure);
      if (error) errors[row.uid] = error;
      return { ...(row.id ? { id: row.id } : {}), content: { kind: 'figure', figure: value } };
    }
    const value = row.text.trim();
    if (!value) errors[row.uid] = 'Write this option, or remove it.';
    return { ...(row.id ? { id: row.id } : {}), content: { kind: 'text', text: value } };
  });
  if (options.length < 3) errors.options = 'A question needs at least three options.';

  const answer = draft.options.findIndex((row) => row.uid === draft.answer);
  if (answer < 0) errors.answer = 'Mark which option is correct.';

  return {
    request: { category: draft.category, difficulty: draft.difficulty, status: draft.status, prompt, options, answer },
    errors,
  };
}

/**
 * Sort what the server found wrong into the same fields as readQuestion.
 * Anything that fits no field is returned under `form`.
 */
export function placeQuestionIssues(issues, draft) {
  const errors = {};
  const add = (field, message) => {
    errors[field] = errors[field] ? `${errors[field]} ${message}` : message;
  };
  for (const { path, message } of issues) {
    const option = /^options\.(\d+)(?:\.content(?:\.(?:text|figure))?)?\.?(.*)$/.exec(path);
    const inPrompt = /^prompt\.(text|body|figure|cols|cells|hole)\.?(.*)$/.exec(path);
    const where = (rest) => (rest ? `At ${rest}: ${message}` : message);
    if (option && draft.options[Number(option[1])]) add(draft.options[Number(option[1])].uid, where(option[2]));
    else if (inPrompt) add(inPrompt[1], where(inPrompt[2]));
    else if (path === 'options') add('options', message);
    else if (path === 'answer' || path === 'answerId') add('answer', message);
    else add('form', path ? `${path}: ${message}` : message);
  }
  return errors;
}

/* ------------------------------------------------------------ statements */

/** A draft of a stored statement, or a new one for `set` (from the overview). */
export function statementDraft(set, statement) {
  const options = Object.fromEntries(set.options.map((o) => [o.id, '']));
  for (const o of statement?.options ?? []) options[o.id] = o.text;
  return {
    set: set.id,
    text: statement?.text ?? '',
    facet: statement?.facet ?? '',
    reverse: statement?.reverse ?? false,
    status: statement?.status === 'draft' || statement?.status === 'retired' ? 'draft' : 'active',
    options,
  };
}

/** Fields: text, facet and one per option (`option:<id>`). */
export function readStatement(draft, set) {
  const errors = {};
  const text = draft.text.trim();
  if (!text) errors.text = set.kind === 'choice' ? 'Describe the situation.' : 'Write the statement.';

  const request = { set: set.id, text, status: draft.status };
  if (set.kind === 'choice') {
    request.options = set.options.map(({ id, label }) => {
      const value = (draft.options[id] ?? '').trim();
      if (!value) errors[`option:${id}`] = `Write what the "${label}" answer says.`;
      return { id, text: value };
    });
  } else if (set.facets.length > 0) {
    if (!draft.facet) errors.facet = 'Choose what this statement is about.';
    request.facet = draft.facet || null;
    request.reverse = draft.reverse;
  }
  return { request, errors };
}

export function placeStatementIssues(issues) {
  const errors = {};
  for (const { path, message } of issues) {
    const option = /^options\.([a-z]+)$/.exec(path);
    const field = option ? `option:${option[1]}` : path === 'text' || path === 'facet' ? path : 'form';
    errors[field] = errors[field] ? `${errors[field]} ${message}` : message;
  }
  return errors;
}
