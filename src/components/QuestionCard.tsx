import { useEffect, useRef, useState } from 'react';
import { imageUrl, useBank } from '../lib/bank';
import { checkNumeric, expectedNumeric, isExact, toleranceLabel } from '../lib/grading';
import type { Question } from '../lib/types';
import { CommonMistake } from './CommonMistake';
import { Rich } from './Rich';
import { Lightbox, Zoomable } from './Zoomable';

export interface Result { correct: boolean; ms: number }

// null hides the tag; unknown tags are shown as written.
const SOURCE_LABELS: Record<string, string | null> = {
  'user-pdf': 'Asked in a real interview',
  web: 'Common interview topic',
  original: null,
};

export function SourceNote({ source }: { source?: string }) {
  const tag = source?.trim();
  if (!tag) return null;
  const label = tag.toLowerCase() in SOURCE_LABELS ? SOURCE_LABELS[tag.toLowerCase()] : tag;
  return label ? <p className="source">{label}</p> : null;
}

interface Props {
  q: Question;
  onAnswered: (r: Result) => void;
  onNext: () => void;
  nextLabel?: string;
  showMeta?: boolean;
}

const DIFF = ['', 'Easy', 'Medium', 'Hard'];

export function Difficulty({ d }: { d: number }) {
  return (
    <span className={`diff diff-${d}`} title={DIFF[d]}>
      {[1, 2, 3].map((i) => <i key={i} className={i <= d ? 'on' : ''} />)}
      <span>{DIFF[d]}</span>
    </span>
  );
}

/** Open questions may carry the model answer in `answer` and interview context in `explanation`. */
export function ModelAnswer({ q }: { q: Question }) {
  const model = typeof q.answer === 'string' && q.answer.trim() ? q.answer : q.explanation;
  const notes = model !== q.explanation ? q.explanation?.trim() : '';
  return (
    <div className="explain">
      <h4>Model answer</h4>
      <Rich text={model} />
      {notes && (
        <div className="explain-notes">
          <h5>Notes</h5>
          <Rich text={notes} />
        </div>
      )}
    </div>
  );
}

function formatAnswer(q: Question) {
  const n = expectedNumeric(q);
  if (n === null) return String(q.answer ?? '');
  const s = Math.abs(n) >= 1e5 || (Math.abs(n) < 1e-3 && n !== 0) ? n.toExponential(3) : String(+n.toPrecision(5));
  return `${s}${q.units ? ' ' + q.units : ''}`;
}

export function QuestionCard({ q, onAnswered, onNext, nextLabel = 'Next', showMeta = true }: Props) {
  const { topicName, numberOf } = useBank();
  const [picked, setPicked] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [result, setResult] = useState<boolean | null>(null);
  const [openRevealed, setOpenRevealed] = useState(false);
  const [checks, setChecks] = useState<boolean[]>([]);
  const [zoom, setZoom] = useState<string | null>(null);
  const t0 = useRef(performance.now());
  const inputRef = useRef<HTMLInputElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const done = result !== null;

  useEffect(() => {
    if (q.type === 'numeric') inputRef.current?.focus();
  }, [q]);

  useEffect(() => {
    if (done) nextRef.current?.focus();
  }, [done]);

  const finish = (correct: boolean) => {
    if (done) return;
    setResult(correct);
    onAnswered({ correct, ms: performance.now() - t0.current });
  };

  const pick = (i: number) => {
    if (done) return;
    setPicked(i);
    finish(i === q.answerIndex);
  };

  const submitNumeric = () => {
    if (done || !text.trim()) return;
    finish(checkNumeric(q, text));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT') return;
      if (!done && q.type === 'mcq') {
        const n = parseInt(e.key, 10);
        if (n >= 1 && n <= choiceCount) { e.preventDefault(); pick(n - 1); }
        const letter = 'abcdefgh'.indexOf(e.key.toLowerCase());
        if (e.key.length === 1 && letter >= 0 && letter < choiceCount) { e.preventDefault(); pick(letter); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const hasChoiceImages = !!q.choiceImages?.some(Boolean);
  const choiceCount = Math.max(q.choices?.length ?? 0, q.choiceImages?.length ?? 0);
  const choiceState = (i: number) => (!done ? '' : i === q.answerIndex ? 'right' : i === picked ? 'wrong' : 'dim');
  const keyPoints = q.keyPoints ?? [];
  const pct = keyPoints.length ? checks.filter(Boolean).length / keyPoints.length : 0;

  return (
    <article className={`qcard ${done ? (result ? 'is-right' : 'is-wrong') : ''}`}>
      {showMeta && (
        <header className="qmeta">
          <span className="qnum">#{numberOf(q)}</span>
          <span className="chip chip-topic">{topicName(q.topic)}</span>
          {q.subtopic && <span className="chip">{q.subtopic}</span>}
          <span className="chip chip-type">{q.type === 'mcq' ? 'Multiple choice' : q.type === 'numeric' ? 'Numeric' : 'Open'}</span>
          <Difficulty d={q.difficulty} />
        </header>
      )}

      <div className="qprompt"><Rich text={q.prompt} /></div>

      {q.image && (
        <figure className="qimage">
          <Zoomable src={imageUrl(q.image)} alt={`Figure for question ${numberOf(q)}`} />
          <figcaption>Click the figure to zoom</figcaption>
        </figure>
      )}

      {q.type === 'mcq' && !hasChoiceImages && (
        <ol className="choices">
          {(q.choices ?? []).map((c, i) => (
            <li key={i}>
              <button className={`choice ${choiceState(i)}`} onClick={() => pick(i)} disabled={done}>
                <kbd>{String.fromCharCode(65 + i)}</kbd>
                <Rich text={c} />
              </button>
            </li>
          ))}
        </ol>
      )}

      {q.type === 'mcq' && hasChoiceImages && (
        <ol className={`choices choices-grid n${choiceCount}`}>
          {Array.from({ length: choiceCount }, (_, i) => {
            const img = q.choiceImages?.[i];
            const letter = String.fromCharCode(65 + i);
            const rawLabel = q.choices?.[i]?.trim();
            const label = rawLabel && !new RegExp(`^(option|choice)\\s*${letter}$`, 'i').test(rawLabel) ? rawLabel : '';
            return (
              <li key={i} className={`ichoice ${choiceState(i)}`}>
                <button className={`choice choice-img ${choiceState(i)}`} onClick={() => pick(i)} disabled={done} aria-label={`Choice ${letter}${label ? ': ' + label : ''}`}>
                  <kbd>{letter}</kbd>
                  {img && <span className="paper"><img src={imageUrl(img)} alt={`Choice ${letter}`} loading="lazy" draggable={false} /></span>}
                  {label && <span className="choice-caption"><Rich text={label} /></span>}
                </button>
                {img && (
                  <button type="button" className="zoom-btn" title="Zoom" aria-label={`Zoom choice ${letter}`} onClick={() => setZoom(img)}>⤢</button>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {zoom && <Lightbox src={imageUrl(zoom)} alt="Zoomed choice" onClose={() => setZoom(null)} />}

      {q.type === 'numeric' && (
        <form className="numeric" onSubmit={(e) => { e.preventDefault(); submitNumeric(); }}>
          <div className={`numeric-field ${done ? (result ? 'right' : 'wrong') : ''}`}>
            <input
              ref={inputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={done}
              inputMode="decimal"
              placeholder="e.g. 4.7k, 0.25, 1e-3"
              aria-label="Your answer"
            />
            {q.units && <span className="units">{q.units}</span>}
          </div>
          {!done && <button className="btn btn-primary" type="submit" disabled={!text.trim()}>Submit ⏎</button>}
          <p className="hint">{isExact(q) ? 'Exact answer' : `Tolerance ${toleranceLabel(q)}`}. SI prefixes OK (p n µ/u m k M G).</p>
        </form>
      )}

      {q.type === 'open' && !done && (
        <div className="open">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Talk it through like you're at the whiteboard. Type your answer, or just think it, then reveal."
            rows={5}
          />
          {!openRevealed ? (
            <button className="btn btn-primary" onClick={() => setOpenRevealed(true)}>Reveal model answer</button>
          ) : (
            <>
              <ModelAnswer q={q} />
              {keyPoints.length > 0 && (
                <div className="checklist">
                  <h4>Did you hit these? <span className="muted">({Math.round(pct * 100)}%)</span></h4>
                  {keyPoints.map((k, i) => (
                    <label key={i} className={checks[i] ? 'on' : ''}>
                      <input type="checkbox" checked={!!checks[i]} onChange={(e) => { const c = [...checks]; c[i] = e.target.checked; setChecks(c); }} />
                      <Rich text={k} />
                    </label>
                  ))}
                </div>
              )}
              <div className="row">
                <button className="btn btn-good" onClick={() => finish(true)}>I nailed it</button>
                <button className="btn btn-bad" onClick={() => finish(false)}>Needs work</button>
              </div>
            </>
          )}
        </div>
      )}

      {done && (
        <section className="feedback">
          <div className={`verdict ${result ? 'right' : 'wrong'}`}>
            {result ? 'Correct' : 'Not quite'}
            {q.type === 'numeric' && <span className="answer">Answer: <b>{formatAnswer(q)}</b></span>}
          </div>
          {q.type !== 'open' && <div className="explain"><Rich text={q.explanation} /></div>}
          {q.type !== 'open' && keyPoints.length > 0 && (
            <ul className="keypoints">{keyPoints.map((k, i) => <li key={i}><Rich text={k} /></li>)}</ul>
          )}
          <CommonMistake text={q.commonMistake} />
          <SourceNote source={q.source} />
          <button ref={nextRef} className="btn btn-primary btn-next" onClick={onNext}>{nextLabel} →</button>
        </section>
      )}
    </article>
  );
}
