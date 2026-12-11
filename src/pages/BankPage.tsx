import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Difficulty } from '../components/QuestionCard';
import { Rich } from '../components/Rich';
import { Segmented, TopicFilter } from '../components/TopicFilter';
import { useBank } from '../lib/bank';
import { useProgress } from '../lib/storage';

const oneLine = (s: string) => s.replace(/\$\$([\s\S]+?)\$\$/g, '$$$1$$').replace(/\n/g, ' ');

export default function BankPage() {
  const { questions, topicName, numberOf, loading } = useBank();
  const p = useProgress();
  const [params, setParams] = useSearchParams();
  const topics = params.get('topic')?.split(',').filter(Boolean) ?? [];
  const [type, setType] = useState<'all' | 'mcq' | 'numeric' | 'open'>('all');
  const [status, setStatus] = useState<'all' | 'unseen' | 'missed' | 'right'>('all');
  const [q, setQ] = useState('');

  if (loading) return <div className="page"><p className="muted">Loading…</p></div>;

  const statusOf = (id: string | number) => {
    const a = p.attempts[String(id)] ?? (p.design[String(id)] ? { last: p.design[String(id)].lastPct >= 70 } : undefined);
    return !a ? 'unseen' : a.last ? 'right' : 'missed';
  };
  const needle = q.trim().toLowerCase();
  const rows = questions
    .map((x) => ({ x, n: numberOf(x) }))
    .filter(({ x }) => (topics.length === 0 || topics.includes(x.topic))
      && (type === 'all' || x.type === type)
      && (status === 'all' || statusOf(x.id) === status)
      && (!needle || x.prompt.toLowerCase().includes(needle) || (x.subtopic ?? '').toLowerCase().includes(needle)));
  const ids = rows.map((r) => r.n).join(',');

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Question bank</p>
        <h1>{questions.length} questions</h1>
        <p className="muted">Click any question to play it. Next steps through the current filtered list.</p>
      </header>
      <div className="panel compact">
        <TopicFilter selected={topics} onChange={(t) => setParams(t.length ? { topic: t.join(',') } : {})} pool={questions} />
        <div className="setup-row">
          <Segmented label="Type" value={type} onChange={setType} options={[{ v: 'all', label: 'All types' }, { v: 'mcq', label: 'MCQ' }, { v: 'numeric', label: 'Numeric' }, { v: 'open', label: 'Open' }]} />
          <Segmented label="Status" value={status} onChange={setStatus} options={[{ v: 'all', label: 'Any' }, { v: 'unseen', label: 'Unseen' }, { v: 'missed', label: 'Missed' }, { v: 'right', label: 'Got right' }]} />
          <input className="search" placeholder="Search prompts" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <ol className="bank-list">
        {rows.map(({ x, n }) => (
          <li key={String(x.id)}>
            <Link to={`/bank/${n}`} state={{ list: ids }} className={`bank-row s-${statusOf(x.id)}`}>
              <span className="qnum">#{n}</span>
              <span className="status-dot" title={statusOf(x.id)} />
              <span className="bank-prompt"><Rich text={oneLine(x.prompt)} /></span>
              <span className="bank-tags">
                {x.image || x.choiceImages?.some(Boolean) ? <span className="chip" title="Has figure">▣</span> : null}
                <span className="chip chip-topic">{topicName(x.topic)}</span>
                <span className="chip chip-type">{x.type}</span>
                <Difficulty d={x.difficulty} />
              </span>
            </Link>
          </li>
        ))}
        {rows.length === 0 && <li className="muted">Nothing matches.</li>}
      </ol>
    </div>
  );
}
