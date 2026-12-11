import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { QuestionCard } from '../components/QuestionCard';
import { useBank } from '../lib/bank';
import { sfx } from '../lib/sound';
import { recordAnswer } from '../lib/storage';

export default function BankPlay() {
  const { num } = useParams();
  const { questions, byNumber, numberOf, loading } = useBank();
  const nav = useNavigate();
  const loc = useLocation();
  const n = parseInt(num ?? '1', 10);
  const q = byNumber.get(n);

  const list: number[] = ((loc.state as { list?: string } | null)?.list ?? '')
    .split(',').filter(Boolean).map(Number);
  const seq = list.length ? list : questions.map(numberOf);
  const pos = seq.indexOf(n);
  const nextN = pos >= 0 && pos + 1 < seq.length ? seq[pos + 1] : null;
  const prevN = pos > 0 ? seq[pos - 1] : null;
  const go = (m: number | null) => m && nav(`/bank/${m}`, { state: loc.state });

  if (loading) return <div className="page"><p className="muted">Loading…</p></div>;
  if (!q) return <div className="page"><p>No question #{num}. <Link to="/bank">Back to bank</Link></p></div>;

  return (
    <div className="page run">
      <div className="hud">
        <div className="hud-left">
          <Link to="/bank" className="btn btn-ghost btn-sm">← Bank</Link>
          <span className="muted">{pos >= 0 ? `${pos + 1} of ${seq.length}` : ''}{list.length ? ' (filtered)' : ''}</span>
        </div>
        <div className="hud-right">
          <button className="btn btn-ghost btn-sm" disabled={!prevN} onClick={() => go(prevN)}>← Prev</button>
          <button className="btn btn-ghost btn-sm" disabled={!nextN} onClick={() => go(nextN)}>Skip →</button>
        </div>
      </div>
      <QuestionCard
        key={n}
        q={q}
        onAnswered={({ correct }) => { recordAnswer(q.id, correct, correct ? 10 : 1); (correct ? sfx.correct : sfx.wrong)(); }}
        onNext={() => (nextN ? go(nextN) : nav('/bank'))}
        nextLabel={nextN ? `Next (#${nextN})` : 'Back to bank'}
      />
    </div>
  );
}
