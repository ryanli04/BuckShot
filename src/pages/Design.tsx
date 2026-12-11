import { useEffect, useMemo, useState } from 'react';
import { Rich } from '../components/Rich';
import { Difficulty, ModelAnswer, SourceNote } from '../components/QuestionCard';
import { Segmented, TopicFilter, filterPool } from '../components/TopicFilter';
import { Zoomable } from '../components/Zoomable';
import { imageUrl, shuffle, useBank } from '../lib/bank';
import { sfx } from '../lib/sound';
import { recordDesign, useProgress } from '../lib/storage';

function useTimer(running: boolean, resetKey: unknown) {
  const [s, setS] = useState(0);
  useEffect(() => { setS(0); }, [resetKey]);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setS((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [running, resetKey]);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function Design() {
  const { questions, topicName, numberOf, loading } = useBank();
  const progress = useProgress();
  const open = useMemo(() => questions.filter((q) => q.type === 'open'), [questions]);
  const [topics, setTopics] = useState<string[]>([]);
  const [diff, setDiff] = useState(0);
  const pool = filterPool(open, topics, diff);
  const [order, setOrder] = useState<string[]>([]);
  const [idx, setIdx] = useState(0);
  const [answer, setAnswer] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [checks, setChecks] = useState<boolean[]>([]);
  const [graded, setGraded] = useState<number | null>(null);

  const poolKey = pool.map((q) => q.id).join(',');
  useEffect(() => { setOrder(shuffle(pool.map((q) => String(q.id)))); setIdx(0); }, [poolKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const q = pool.find((x) => String(x.id) === order[idx]) ?? pool[0];
  const timer = useTimer(!!q && !revealed, q?.id);

  useEffect(() => { setAnswer(''); setRevealed(false); setChecks([]); setGraded(null); }, [q?.id]);

  if (loading) return <div className="page"><p className="muted">Loading…</p></div>;

  const kp = q?.keyPoints ?? [];
  const hit = checks.filter(Boolean).length;
  const pct = kp.length ? Math.round((100 * hit) / kp.length) : 0;
  const rec = q ? progress.design[String(q.id)] : undefined;

  const grade = () => {
    if (!q) return;
    recordDesign(q.id, pct);
    setGraded(pct);
    (pct >= 70 ? sfx.correct : sfx.wrong)();
  };

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Design interview</p>
        <h1>Explain it like you're in the room</h1>
        <p className="muted">
          Open-ended prompts. Talk through it out loud or type it, then reveal the model answer and check off the key points you actually hit.
        </p>
      </header>
      <div className="panel compact">
        <TopicFilter selected={topics} onChange={setTopics} pool={filterPool(open, [], diff)} />
        <Segmented label="Difficulty" value={diff} onChange={setDiff} options={[{ v: 0, label: 'Mixed' }, { v: 1, label: 'Easy' }, { v: 2, label: 'Medium' }, { v: 3, label: 'Hard' }]} />
      </div>

      {!q ? (
        <div className="panel"><p className="muted">No open questions match this filter yet.</p></div>
      ) : (
        <article className="qcard design-card">
          <header className="qmeta">
            <span className="qnum">#{numberOf(q)}</span>
            <span className="chip chip-topic">{topicName(q.topic)}</span>
            {q.subtopic && <span className="chip">{q.subtopic}</span>}
            <Difficulty d={q.difficulty} />
            <span className="spacer" />
            <span className={`timer ${revealed ? '' : 'live'}`}>⏱ {timer}</span>
            <span className="muted small">{idx + 1}/{pool.length}</span>
          </header>
          <div className="qprompt interviewer">
            <span className="speaker">Interviewer</span>
            <Rich text={q.prompt} />
          </div>
          {q.image && (
            <figure className="qimage"><Zoomable src={imageUrl(q.image)} alt={`Figure for question ${numberOf(q)}`} /><figcaption>Click the figure to zoom</figcaption></figure>
          )}
          <textarea
            className="design-answer"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            rows={8}
            placeholder={'Structure it: clarify requirements → block diagram → key trade-offs → how you would validate it.\nType here, or answer out loud and just hit Reveal.'}
          />
          {!revealed ? (
            <div className="row">
              <button className="btn btn-primary btn-lg" onClick={() => setRevealed(true)}>Reveal model answer</button>
              <button className="btn btn-ghost" onClick={() => setIdx((idx + 1) % pool.length)}>Skip</button>
              {rec && <span className="muted">Best so far: {rec.bestPct}% over {rec.attempts} tries</span>}
            </div>
          ) : (
            <div className="reveal">
              <ModelAnswer q={q} />
              {kp.length > 0 && (
                <div className="checklist">
                  <h4>Key points you hit <span className="muted">{hit}/{kp.length}</span></h4>
                  <div className="meter"><i style={{ width: `${pct}%` }} /></div>
                  {kp.map((k, i) => (
                    <label key={i} className={checks[i] ? 'on' : ''}>
                      <input type="checkbox" checked={!!checks[i]} disabled={graded !== null} onChange={(e) => { const c = [...checks]; c[i] = e.target.checked; setChecks(c); }} />
                      <Rich text={k} />
                    </label>
                  ))}
                </div>
              )}
              <SourceNote source={q.source} />
              <div className="row">
                {graded === null ? (
                  <button className="btn btn-primary btn-lg" onClick={grade}>Lock in {pct}%</button>
                ) : (
                  <span className={`verdict ${graded >= 70 ? 'right' : 'wrong'}`}>{graded >= 70 ? 'Hired energy.' : 'Rep it again.'} {graded}%</span>
                )}
                <button className="btn btn-ghost btn-lg" onClick={() => setIdx((idx + 1) % pool.length)}>Next prompt →</button>
              </div>
            </div>
          )}
        </article>
      )}
    </div>
  );
}
