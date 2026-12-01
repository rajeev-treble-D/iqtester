import { useEffect, useState } from 'react';

import { FigureSvg } from './FigureSvg';

export const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

/**
 * Whether the mouse has moved since these options appeared. Each step brings
 * new options in the same places, so right after an answer the pointer is
 * still over the same position on the next one, and its hover highlight
 * would look like an answer already picked. Hover is shown only once the
 * mouse moves (styles/app.css, `.options[data-pointer]`).
 */
function usePointerMoved() {
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    if (moved) return undefined;
    const onMove = (e) => {
      // Browsers send a still pointer's events too when the page changes under it.
      if (e.movementX || e.movementY) setMoved(true);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [moved]);
  return moved;
}

/**
 * The answer buttons. `scale="likert"` is the agree/disagree set: no letters,
 * and a tint that runs from agreement to disagreement.
 */
export function Options({ options, selected, disabled, onSelect, pieces = false, scale }) {
  const figures = options.some((o) => o.kind === 'figure');
  const likert = scale === 'likert';
  const pointerMoved = usePointerMoved();
  return (
    <div
      className={`options ${figures ? 'options--figures' : 'options--text'}${likert ? ' options--likert' : ''}`}
      role="group"
      aria-label="Answer options"
      data-pointer={pointerMoved ? 'moved' : undefined}
    >
      {options.map((option, i) => {
        const key = OPTION_KEYS[i] ?? String(i + 1);
        return (
          <button
            key={i}
            type="button"
            className="option"
            data-selected={selected === i || undefined}
            data-tone={likert ? i : undefined}
            disabled={disabled}
            onClick={() => onSelect(i)}
            aria-label={option.kind !== 'text' ? `Option ${key}` : likert ? option.text : `${key}: ${option.text}`}
          >
            {!likert && (
              <span className="option__key" aria-hidden="true">
                {key}
              </span>
            )}
            {option.kind === 'text' ? (
              <span className="option__text">{option.text}</span>
            ) : (
              <FigureSvg
                figure={option.figure}
                className={pieces ? 'option__figure option__figure--piece' : 'option__figure'}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
