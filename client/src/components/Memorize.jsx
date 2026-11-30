import { useEffect, useRef, useState } from 'react';

/**
 * Something to remember. A single word stays until you say you have it. A
 * sequence (digits or letters) or a list of words is on screen for a fixed
 * time, and then the quiz moves on by itself.
 *
 * `failed` means moving on didn't reach the server: the content stays hidden
 * and a button lets you try again.
 */
export function Memorize({ step, busy, failed, onDone }) {
  return step.variant === 'word' ? (
    <WordCard step={step} busy={busy} onDone={onDone} />
  ) : (
    <TimedCard step={step} failed={failed} onDone={onDone} />
  );
}

function WordCard({ step, busy, onDone }) {
  return (
    <>
      <header className="screen__head">
        <p className="eyebrow">Memory</p>
        <h1 className="question__text">Memorize this word</h1>
        <p className="screen__sub">You will be asked about it later in the quiz.</p>
      </header>
      <div className="memo">
        <p className="memo__word">{step.word}</p>
      </div>
      <p className="screen__hint">Continue whenever you are ready.</p>
      <button className="button button--primary button--wide" type="button" onClick={onDone} disabled={busy} autoFocus>
        I've memorized it
      </button>
    </>
  );
}

/** Milliseconds left on screen, counting down from what the server says is left; calls `onDone` at zero. */
function useCountdown(remainingMs, onDone) {
  // Fixed when the step first appears; the server decides how much time is left.
  const endsAt = useRef(Date.now() + remainingMs);
  const [left, setLeft] = useState(remainingMs);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const tick = () => {
      const remaining = endsAt.current - Date.now();
      setLeft(Math.max(0, remaining));
      if (remaining <= 0) {
        window.clearInterval(id);
        done.current();
      }
    };
    const id = window.setInterval(tick, 100);
    tick();
    return () => window.clearInterval(id);
  }, []);

  return left;
}

function TimedCard({ step, failed, onDone }) {
  const left = useCountdown(step.remainingMs, onDone);
  const list = step.variant === 'words';
  const content = list ? step.words : step.items;
  const visible = left > 0 && content;
  const seconds = Math.ceil(left / 1000);
  const title = list
    ? 'Memorize this list of words'
    : step.symbols === 'letters'
      ? 'Memorize this letter sequence'
      : 'Memorize this number sequence';

  return (
    <>
      <header className="screen__head">
        <p className="eyebrow">Memory</p>
        <h1 className="question__text">{title}</h1>
      </header>
      <div className="memo">
        {list ? (
          <ul className="memo__list">
            {(content ?? []).map((word, i) => (
              <li key={i}>{visible ? word : ''}</li>
            ))}
          </ul>
        ) : (
          <div className="memo__digits">
            {(content ?? []).map((item, i) => (
              <span className="memo__digit" key={i}>
                {visible ? item : ''}
              </span>
            ))}
          </div>
        )}
        <div className="memo__timer" aria-hidden="true">
          <div className="memo__timer-bar" style={{ transform: `scaleX(${step.showMs ? left / step.showMs : 0})` }} />
        </div>
      </div>
      {visible ? (
        <p className="screen__hint" role="timer">
          Disappears in <strong>{seconds}</strong> {seconds === 1 ? 'second' : 'seconds'}
        </p>
      ) : failed ? (
        <button className="button button--primary button--wide" type="button" onClick={onDone}>
          Continue
        </button>
      ) : (
        <p className="screen__hint" role="status">
          Time is up...
        </p>
      )}
    </>
  );
}
