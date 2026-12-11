import { useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { HighScores, pad } from '../components/HighScores';
import { PixelBolt } from '../components/Pixel';
import { QuestionCard, type Result } from '../components/QuestionCard';
import { Rich } from '../components/Rich';
import { Segmented, TopicFilter, filterPool } from '../components/TopicFilter';
import { shuffle, useBank } from '../lib/bank';
import { scoreFor } from '../lib/grading';
import { sfx } from '../lib/sound';
import { recordAnswer, recordRun, useProgress } from '../lib/storage';
import type { Question } from '../lib/types';

type Phase = 'setup' | 'run' | 'over';
type Outcome = 'cleared' | 'out' | 'quit';
interface Log { q: Question; correct: boolean; points: number }

const LIVES = 3;

export default function PlayRoute() {
  const { mode } = useParams();
  return <Play key={mode} />;
}

function Play() {
  const { mode: raw } = useParams();
  const mode: 'classic' | 'endless' = raw === 'endless' ? 'endless' : 'classic';
  const [params] = useSearchParams();
  const { questions, topicName, numberOf, loading } = useBank();
  const progress = useProgress();

  const quizzable = useMemo(() => questions.filter((q) => q.type !== 'open'), [questions]);
  const [topics, setTopics] = useState<string[]>(() => (params.get('topic') ? [params.get('topic')!] : []));
  const [diff, setDiff] = useState(0);
  const [length, setLength] = useState(10);
  const [includeOpen, setIncludeOpen] = useState(false);

  const [phase, setPhase] = useState<Phase>('setup');
  const [deck, setDeck] = useState<Question[]>([]);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [log, setLog] = useState<Log[]>([]);
  const [flash, setFlash] = useState<{ pts: number; key: number } | null>(null);
  const [finish, setFinish] = useState<{ at: number; newBest: boolean; outcome: Outcome }>({ at: 0, newBest: false, outcome: 'quit' });
  const runTopics = useRef<string[]>([]);
  const arcade = progress.settings.style === 'arcade';

  const base = includeOpen ? questions : quizzable;
  const pool = filterPool(base, topics, diff);

  const start = () => {
    let d = shuffle(pool);
    if (mode === 'classic') d = d.slice(0, length);
    else d = [...d].sort((a, b) => a.difficulty - b.difficulty || Math.random() - 0.5);
    runTopics.current = topics;
    sfx.start();
    setDeck(d); setI(0); setScore(0); setCombo(0); setMaxCombo(0); setLives(LIVES); setLog([]);
    setPhase('run');
  };

  const end = (outcome: Outcome) => {
    const correct = log.filter((l) => l.correct).length;
    const at = Date.now();
    const newBest = score > 0 && score > progress.best[mode];
    recordRun({ mode, score, correct, total: log.length, topics: runTopics.current, at }, maxCombo, mode === 'endless' ? maxCombo : 0);
    (newBest ? sfx.highScore : sfx.over)();
    setFinish({ at, newBest, outcome });
    setPhase('over');
  };

  const q = deck[i];

  const onAnswered = ({ correct, ms }: Result) => {
    const nextCombo = correct ? combo + 1 : 0;
    const pts = correct ? scoreFor(q.difficulty, ms, combo) : 0;
    recordAnswer(q.id, correct, pts ? Math.round(pts / 10) : 1);
    setCombo(nextCombo);
    setMaxCombo((m) => Math.max(m, nextCombo));
    setScore((s) => s + pts);
    setLog((l) => [...l, { q, correct, points: pts }]);
    if (correct) {
      (nextCombo > 0 && nextCombo % 5 === 0 ? sfx.combo : sfx.correct)();
      setFlash({ pts, key: Date.now() });
    } else {
      sfx.wrong();
      if (mode === 'classic') setLives((v) => v - 1);
    }
  };

  const outOfLives = mode === 'classic' && lives <= 0;
  const next = () => {
    if (outOfLives) return end('out');
    if (i + 1 >= deck.length) {
      if (mode === 'classic') return end('cleared');
      // recycle a fresh shuffle so Endless never runs dry
      setDeck((d) => [...d, ...shuffle(pool)]);
    }
    setI(i + 1);
  };

  if (loading) return <div className="page"><p className="muted">Loading questions…</p></div>;

  if (phase === 'setup') {
    return (
      <div className="page setup">
        <header className="page-head">
          <p className="eyebrow">{mode === 'classic' ? `Fixed-length run · ${LIVES} lives` : 'No lives, no limit'}</p>
          <h1>{mode === 'classic' ? 'Classic' : 'Endless'}</h1>
          <p className="muted">
            {mode === 'classic'
              ? `5, 10 or 20 questions and ${LIVES} lives. Each wrong answer costs a life; lose all ${LIVES} and it's game over. Answer fast for a speed bonus and chain correct answers for a combo.`
              : 'Questions keep coming and get harder as you go. Nothing ends the run but you: hit End run whenever you want to see your score.'}
          </p>
        </header>
        <div className="panel">
          <h3>Topics</h3>
          <TopicFilter selected={topics} onChange={setTopics} pool={filterPool(base, [], diff)} />
          <div className="setup-row">
            <div>
              <h3>Difficulty</h3>
              <Segmented label="Difficulty" value={diff} onChange={setDiff} options={[{ v: 0, label: 'Mixed' }, { v: 1, label: 'Easy' }, { v: 2, label: 'Medium' }, { v: 3, label: 'Hard' }]} />
            </div>
            {mode === 'classic' && (
              <div>
                <h3>Length</h3>
                <Segmented label="Length" value={length} onChange={setLength} options={[{ v: 5, label: '5' }, { v: 10, label: '10' }, { v: 20, label: '20' }]} />
              </div>
            )}
            <label className="toggle">
              <input type="checkbox" checked={includeOpen} onChange={(e) => setIncludeOpen(e.target.checked)} />
              <span>Include open questions (self-graded)</span>
            </label>
          </div>
          <div className="row setup-go">
            <button className="btn btn-primary btn-lg" onClick={start} disabled={pool.length === 0}>
              {pool.length === 0 ? 'No questions match' : `Start · ${mode === 'classic' ? Math.min(length, pool.length) : pool.length} in pool`}
            </button>
            <span className="muted">Best: {mode === 'classic' ? progress.best.classic : progress.best.endless}</span>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'over') {
    const correct = log.filter((l) => l.correct).length;
    const missed = log.filter((l) => !l.correct);
    const { outcome } = finish;
    const accuracy = `${log.length ? Math.round((100 * correct) / log.length) : 0}%`;
    const banner = mode === 'endless' ? 'Final score'
      : outcome === 'cleared' ? (missed.length === 0 ? 'Perfect!' : 'Stage clear') : 'Game over';
    const eyebrow = mode === 'endless' ? 'Run ended'
      : outcome === 'cleared' ? 'Run complete' : outcome === 'out' ? 'Out of lives' : 'Run ended';
    return (
      <div className="page results">
        <div className="results-card screen">
          {arcade ? (
            <p className={`game-over ${banner === 'Game over' ? 'lose' : ''}`}>{banner}</p>
          ) : (
            <p className="eyebrow">{eyebrow}</p>
          )}
          <h1 className="big-score">{arcade ? pad(score) : score.toLocaleString()}</h1>
          {finish.newBest && <div className="badge-best">{arcade ? 'New high score!' : 'New personal best'}</div>}
          {mode === 'classic' ? (
            <div className="results-stats">
              <div><b>{correct}/{log.length}</b><span>correct</span></div>
              <div><b>{accuracy}</b><span>accuracy</span></div>
              <div><b>x{maxCombo}</b><span>max combo</span></div>
              <div><b>{Math.max(0, lives)}/{LIVES}</b><span>lives left</span></div>
            </div>
          ) : (
            <div className="results-stats">
              <div><b>{log.length}</b><span>answered</span></div>
              <div><b>{accuracy}</b><span>accuracy</span></div>
              <div><b>{maxCombo}</b><span>best streak</span></div>
            </div>
          )}
          {arcade && <HighScores runs={progress.runs} mode={mode} highlightAt={finish.at} />}
          {arcade && <p className="insert-coin small-coin">Continue?</p>}
          <div className="row center">
            <button className="btn btn-primary btn-lg" onClick={start}>Run it back</button>
            <button className="btn btn-ghost btn-lg" onClick={() => setPhase('setup')}>Change setup</button>
          </div>
        </div>
        {missed.length > 0 && (
          <div className="panel">
            <h3>Review what you missed</h3>
            <ul className="review-list">
              {missed.map((l, k) => (
                <li key={k}>
                  <Link to={`/bank/${numberOf(l.q)}`}>#{numberOf(l.q)}</Link>
                  <span className="chip chip-topic">{topicName(l.q.topic)}</span>
                  <span className="review-prompt"><Rich text={l.q.prompt.replace(/\n/g, ' ')} /></span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  const hi = Math.max(progress.best[mode], score);
  const endButton = (
    <button className={`btn btn-sm end-run ${mode === 'endless' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => end('quit')}>
      End run
    </button>
  );
  return (
    <div className="page run">
      {arcade ? (
        <div className="hud arcade-hud">
          <div className="hud-cell">
            <label>1UP</label>
            <b className="score">
              {pad(score)}
              {flash && <em key={flash.key} className="pts-pop">+{flash.pts}</em>}
            </b>
          </div>
          <div className="hud-cell">
            <label>Hi-score</label>
            <b className="hi">{pad(hi)}</b>
          </div>
          {mode === 'classic' ? (
            <>
              <div className="hud-cell">
                <label>Stage {i + 1}/{deck.length}</label>
                <span className="bar pixel-bar"><i style={{ width: `${(100 * log.length) / deck.length}%` }} /></span>
              </div>
              <div className="hud-cell">
                <label>Lives</label>
                <span className="lives" aria-label={`${lives} lives`}>
                  {Array.from({ length: LIVES }, (_, k) => <PixelBolt key={k} on={k < lives} />)}
                </span>
              </div>
            </>
          ) : (
            <div className="hud-cell">
              <label>Answered</label>
              <b className="answered">{log.length}{log.length > 0 && <small> · {Math.round((100 * log.filter((l) => l.correct).length) / log.length)}%</small>}</b>
            </div>
          )}
          <div className="hud-cell">
            <label>Combo</label>
            <b className={`combo ${combo >= 3 ? 'hot' : ''}`}>x{combo}</b>
          </div>
          {endButton}
        </div>
      ) : (
      <div className="hud">
        <div className="hud-left">
          <span className="hud-mode">{mode === 'classic' ? 'Classic' : 'Endless'}</span>
          {mode === 'classic' ? (
            <>
              <span className="hud-progress">
                <span className="bar"><i style={{ width: `${(100 * log.length) / deck.length}%` }} /></span>
                {i + 1}/{deck.length}
              </span>
              <span className="lives" aria-label={`${lives} lives`}>
                {Array.from({ length: LIVES }, (_, k) => <i key={k} className={k < lives ? 'on' : ''}>⚡</i>)}
              </span>
            </>
          ) : (
            <span className="hud-progress answered">{log.length} answered</span>
          )}
        </div>
        <div className="hud-right">
          <span className={`combo ${combo >= 3 ? 'hot' : ''}`}>x{combo} combo</span>
          <span className="score">
            {score.toLocaleString()}
            {flash && <em key={flash.key} className="pts-pop">+{flash.pts}</em>}
          </span>
          {endButton}
        </div>
      </div>
      )}
      {q && <QuestionCard key={`${i}-${q.id}`} q={q} onAnswered={onAnswered} onNext={next} nextLabel={outOfLives ? 'See results' : mode === 'classic' && i + 1 >= deck.length ? 'Finish' : 'Next'} />}
    </div>
  );
}
