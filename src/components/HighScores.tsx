import { scoreInitials } from '../lib/player';
import { useProgress, type RunRecord } from '../lib/storage';

const ORD = ['1ST', '2ND', '3RD', '4TH', '5TH', '6TH', '7TH', '8TH', '9TH', '10TH'];
export const pad = (n: number) => String(Math.max(0, Math.floor(n))).padStart(6, '0');

export function HighScores({ runs, mode, highlightAt, limit = 5 }: { runs: RunRecord[]; mode?: RunRecord['mode']; highlightAt?: number; limit?: number }) {
  const top = runs
    .filter((r) => (!mode || r.mode === mode) && r.score > 0)
    .sort((a, b) => b.score - a.score || a.at - b.at)
    .slice(0, limit);
  const initials = scoreInitials(useProgress().settings.name);
  return (
    <div className="hiscore">
      <h3 className="hiscore-title">{mode ? `${mode} high scores` : 'High scores'}</h3>
      {top.length === 0 ? (
        <p className="hiscore-empty">No scores yet. Insert coin.</p>
      ) : (
        <ol className="hiscore-table">
          {top.map((r, i) => (
            <li key={r.at} className={r.at === highlightAt ? 'me' : ''}>
              <span>{ORD[i]}</span>
              <b>{pad(r.score)}</b>
              <span className="hiscore-name">{initials}</span>
              {!mode && <span className="hiscore-mode">{r.mode === 'classic' ? 'CLS' : 'END'}</span>}
              <span className="hiscore-acc">{r.correct}/{r.total}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
