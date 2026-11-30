import { Component } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FigureSvg } from './figure-svg';
import { PromptView } from './prompt-view';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

/**
 * Keeps a drawing that can't be drawn (figure data that is half typed) from
 * taking the page down with it. Give it a `key` that changes with the data,
 * so it tries again on the next keystroke.
 */
export class Drawing extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) return <NotYet />;
    return this.props.children;
  }
}

const NotYet = () => (
  <p className="text-sm italic text-muted-foreground">This cannot be drawn yet.</p>
);

const Empty = ({ children }) => (
  <span className="text-sm font-normal italic text-muted-foreground">{children}</span>
);

/** Enough of a figure to hand to the renderer. Anything else is still being typed. */
const drawable = (figure) =>
  Boolean(figure) && typeof figure === 'object' && Array.isArray(figure.shapes) && figure.w > 0 && figure.h > 0;

function promptDrawable(prompt) {
  if (prompt.kind === 'figure') return drawable(prompt.figure);
  if (prompt.kind === 'pattern') return drawable(prompt.figure) && Boolean(prompt.hole) && typeof prompt.hole === 'object';
  if (prompt.kind === 'matrix') {
    return Array.isArray(prompt.cells) && prompt.cols > 0 && prompt.cells.every((cell) => cell === null || drawable(cell));
  }
  return true;
}

/** The drawn part of a prompt, small. For the tables. */
export function PromptThumb({ prompt }) {
  if (prompt.kind === 'text' || !promptDrawable(prompt)) return null;
  return (
    <div className="figure-thumb w-[72px] shrink-0 text-foreground">
      <Drawing>
        <PromptView prompt={prompt} />
      </Drawing>
    </div>
  );
}

const optionKey = 'grid size-6 shrink-0 place-items-center rounded-md border border-border bg-muted text-xs font-semibold text-muted-foreground';
const optionBox = 'flex min-h-11 items-center gap-2.5 rounded-lg border border-border px-3 py-2 text-sm';
const correctBox = 'border-green-500 bg-green-500/10';

/**
 * A question the way a visitor sees it, with the correct option marked.
 * `options` are contents (`{ kind, text | figure }`) in the order of the form;
 * visitors get them in a random order.
 */
export function QuestionPreview({ prompt, options, answer }) {
  const figures = options.some((o) => o.kind === 'figure');
  // Redraw from scratch whenever the data changes, so a drawing that failed gets another go.
  const stamp = JSON.stringify([prompt, options]);
  return (
    <div className="text-foreground">
      <p className="mb-3.5 text-lg font-semibold leading-tight tracking-tight text-balance break-words">
        {prompt.text || <Empty>The question appears here.</Empty>}
      </p>
      {prompt.kind === 'text' ? (
        prompt.body &&
        (/[A-Za-z]{3}/.test(prompt.body) ? (
          <p className="mb-3.5 text-sm text-muted-foreground break-words">{prompt.body}</p>
        ) : (
          <p className="mb-3.5 text-2xl font-semibold tabular-nums whitespace-pre-wrap break-words">{prompt.body}</p>
        ))
      ) : promptDrawable(prompt) ? (
        <Drawing key={stamp}>
          <PromptView prompt={prompt} />
        </Drawing>
      ) : (
        <NotYet />
      )}

      <ol className={cn('mt-4 grid gap-2', figures && 'grid-cols-2')}>
        {options.map((option, i) => {
          const correct = i === answer;
          return (
            <li
              key={i}
              className={cn(optionBox, figures && 'relative justify-center px-2.5 pb-2.5 pt-4', correct && correctBox)}
            >
              <span
                className={cn(
                  optionKey,
                  figures && 'absolute start-1.5 top-1.5',
                  correct && 'border-green-600 bg-green-600 text-white',
                )}
              >
                {LETTERS[i] ?? i + 1}
              </span>
              {option.kind === 'text' ? (
                <span className="break-words">{option.text || <Empty>Empty</Empty>}</span>
              ) : drawable(option.figure) ? (
                <Drawing key={stamp}>
                  <FigureSvg figure={option.figure} className="h-auto w-full max-w-24" />
                </Drawing>
              ) : (
                <NotYet />
              )}
              {correct && (
                <span
                  className={cn(
                    'ms-auto inline-flex items-center gap-1 text-xs font-semibold text-green-700 dark:text-green-400',
                    figures && 'absolute end-2 top-2',
                  )}
                >
                  <Check className="size-3.5" />
                  Correct
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** A statement the way a visitor sees it. `options` are the texts of the buttons. */
export function StatementPreview({ text, options, likert = false }) {
  return (
    <div className="text-foreground">
      <p className="mb-3.5 text-lg font-semibold leading-tight tracking-tight text-balance break-words">
        {text || <Empty>The statement appears here.</Empty>}
      </p>
      <ol className="mt-4 grid gap-2">
        {options.map((option, i) => (
          <li key={i} className={cn(optionBox, likert && 'min-h-9 justify-center')}>
            {!likert && <span className={optionKey}>{LETTERS[i]}</span>}
            <span className="break-words">{option || <Empty>Empty</Empty>}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
