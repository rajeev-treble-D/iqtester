import { DIMENSIONS, STATEMENTS, TRAITS } from '../content/statements.js';

/**
 * Statements come from two places: the ones the app ships with
 * (content/statements.js) and what the admin panel saved in MongoDB. A saved
 * statement with the key of a built-in one replaces it; any other is an
 * addition. Deleting a built-in statement saves it as 'retired'.
 *
 * So a fresh database already has every statement, and nothing the admin
 * panel changed is lost when the code is updated.
 */

const BUILT_IN = new Set(STATEMENTS.map((s) => s.key));

/** Every set a statement can belong to: the self-rating, the mindset traits and the style dimensions. */
export const SETS = ['self', ...Object.keys(TRAITS), ...Object.keys(DIMENSIONS)];

/**
 * What a set is made of. A mindset trait has facets and is answered on the
 * agree/disagree scale; a style dimension has one option per style.
 */
export function setInfo(set) {
  const named = (entries) => Object.entries(entries).map(([id, [label]]) => ({ id, label }));
  if (set === 'self') return { id: set, label: 'Self-rating', kind: 'likert', facets: [], options: [] };
  if (TRAITS[set]) return { id: set, label: TRAITS[set].label, kind: 'likert', facets: named(TRAITS[set].facets), options: [] };
  if (DIMENSIONS[set]) {
    return { id: set, label: DIMENSIONS[set].label, kind: 'choice', facets: [], options: named(DIMENSIONS[set].options) };
  }
  return undefined;
}

/** One shape for both sources, so the rest of the code never has to ask where a statement came from. */
const plain = ({ key, kind, set, facet, text, reverse, options, status }) => ({
  key,
  kind,
  set,
  facet: facet ?? null,
  text,
  reverse: Boolean(reverse),
  ...(kind === 'choice' ? { options: options.map((o) => ({ id: o.id, text: o.text })) } : {}),
  status: status ?? 'active',
});

/**
 * The built-in statements with the saved ones laid over them, in authoring
 * order with additions last. Includes hidden and deleted statements (see
 * `status`), because an attempt in progress may still have to show one.
 */
export function effectiveStatements(saved = []) {
  const byKey = new Map(STATEMENTS.map((s) => [s.key, { ...plain(s), source: 'built-in' }]));
  for (const doc of saved) {
    byKey.set(doc.key, { ...plain(doc), source: BUILT_IN.has(doc.key) ? 'edited' : 'added' });
  }
  return [...byKey.values()];
}
