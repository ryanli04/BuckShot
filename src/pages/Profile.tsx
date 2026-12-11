import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useBank } from '../lib/bank';
import { Segmented } from '../components/TopicFilter';
import { avatarInitials, displayName } from '../lib/player';
import { exportProgress, importProgress, liveStreak, resetProgress, setCrt, setName, setSound, setStyle, setTheme, useProgress } from '../lib/storage';

const LEVELS = ['Breadboarder', 'Solder Apprentice', 'Bring-up Tech', 'Validation Engineer', 'Power Wrangler', 'Signal Integrity Sage', 'Principal Power Architect'];

export default function Profile() {
  const { questions, topics, topicName } = useBank();
  const p = useProgress();
  const file = useRef<HTMLInputElement>(null);

  const qTopic = new Map(questions.map((q) => [String(q.id), q.topic]));
  const per = new Map<string, { seen: number; correct: number; unique: number }>();
  let seen = 0, correct = 0;
  for (const [id, a] of Object.entries(p.attempts)) {
    const t = qTopic.get(id);
    seen += a.seen; correct += a.correct;
    if (!t) continue;
    const s = per.get(t) ?? { seen: 0, correct: 0, unique: 0 };
    s.seen += a.seen; s.correct += a.correct; s.unique += 1;
    per.set(t, s);
  }
  const totals = new Map<string, number>();
  questions.forEach((q) => totals.set(q.topic, (totals.get(q.topic) ?? 0) + 1));

  const rows = topics
    .filter((t) => totals.get(t.id))
    .map((t) => {
      const s = per.get(t.id) ?? { seen: 0, correct: 0, unique: 0 };
      return { id: t.id, name: t.name, ...s, total: totals.get(t.id)!, acc: s.seen ? s.correct / s.seen : null };
    });
  const weak = rows.filter((r) => r.acc !== null && r.seen >= 3).sort((a, b) => a.acc! - b.acc!).slice(0, 3);
  const level = Math.min(LEVELS.length - 1, Math.floor(Math.sqrt(p.xp / 50)));
  const nextXp = 50 * (level + 1) ** 2;
  const designs = Object.values(p.design);

  const download = () => {
    const blob = new Blob([exportProgress()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `buckshot-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };

  return (
    <div className="page">
      <header className="page-head profile-head">
        <div className="avatar">{avatarInitials(p.settings.name)}</div>
        <div>
          <p className="eyebrow">Profile</p>
          <h1>{displayName(p.settings.name)}</h1>
          <p className="muted">Level {level + 1} · {LEVELS[level]} · {p.xp} XP{level < LEVELS.length - 1 ? ` (next at ${nextXp})` : ''}</p>
          <div className="meter"><i style={{ width: `${Math.min(100, (100 * p.xp) / nextXp)}%` }} /></div>
        </div>
      </header>

      <section className="stats-strip">
        <div><b>{seen}</b><span>answers</span></div>
        <div><b>{seen ? Math.round((100 * correct) / seen) + '%' : '—'}</b><span>accuracy</span></div>
        <div><b>{p.best.classic}</b><span>best classic</span></div>
        <div><b>{p.best.endless}</b><span>best endless</span></div>
        <div><b>x{p.best.combo}</b><span>best combo</span></div>
        <div><b>⚡ {liveStreak(p)}</b><span>streak (best {p.streak.best})</span></div>
      </section>

      <div className="two-col">
        <section className="panel">
          <h3>Accuracy by topic</h3>
          <div className="topic-bars">
            {rows.map((r) => (
              <div key={r.id} className="topic-bar">
                <div className="topic-bar-head">
                  <span>{r.name}</span>
                  <span className="muted">{r.acc === null ? 'not started' : `${Math.round(r.acc * 100)}% · ${r.unique}/${r.total} seen`}</span>
                </div>
                <div className="meter"><i className={r.acc === null ? '' : r.acc < 0.5 ? 'bad' : r.acc < 0.75 ? 'mid' : 'good'} style={{ width: `${r.acc === null ? 0 : Math.max(4, r.acc * 100)}%` }} /></div>
              </div>
            ))}
          </div>
        </section>
        <div className="stack">
          <section className="panel">
            <h3>Weak topics</h3>
            {weak.length === 0 ? (
              <p className="muted">Answer at least 3 in a topic to get a read on it.</p>
            ) : (
              <ul className="weak-list">
                {weak.map((w) => (
                  <li key={w.id}>
                    <span>{w.name} <b>{Math.round(w.acc! * 100)}%</b></span>
                    <span className="row">
                      <Link className="btn btn-sm btn-ghost" to={`/study/${w.id}`}>Study</Link>
                      <Link className="btn btn-sm btn-primary" to={`/play/classic?topic=${w.id}`}>Drill</Link>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="panel">
            <h3>Design interview</h3>
            <p className="muted">
              {designs.length ? `${designs.length} prompts attempted · avg best ${Math.round(designs.reduce((s, d) => s + d.bestPct, 0) / designs.length)}% of key points` : 'No design prompts yet.'}
            </p>
          </section>
          <section className="panel">
            <h3>Recent runs</h3>
            {p.runs.length === 0 ? <p className="muted">No runs yet.</p> : (
              <ul className="runs">
                {p.runs.slice(0, 8).map((r, i) => (
                  <li key={i}>
                    <span className="chip">{r.mode}</span>
                    <b>{r.score.toLocaleString()}</b>
                    <span className="muted">{r.correct}/{r.total} · {r.topics.length ? r.topics.map(topicName).join(', ') : 'all topics'}</span>
                    <span className="muted small">{new Date(r.at).toLocaleDateString()}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="panel settings">
            <h3>Settings</h3>
            <label className="setting">
              <span>Your name</span>
              <input className="search name-input" type="text" value={p.settings.name} maxLength={24} placeholder="Player" autoComplete="nickname" onChange={(e) => setName(e.target.value)} />
            </label>
            <div className="setting">
              <span>Look</span>
              <Segmented label="Look" value={p.settings.style} onChange={setStyle} options={[{ v: 'arcade', label: 'Arcade' }, { v: 'modern', label: 'Modern' }]} />
            </div>
            <div className="setting">
              <span>Colors</span>
              <Segmented label="Colors" value={p.settings.theme} onChange={setTheme} options={[{ v: 'dark', label: 'Dark' }, { v: 'light', label: 'Light' }]} />
            </div>
            <label className="toggle">
              <input type="checkbox" checked={p.settings.crt} disabled={p.settings.style !== 'arcade'} onChange={(e) => setCrt(e.target.checked)} />
              <span>CRT scanlines (arcade look only)</span>
            </label>
            <label className="toggle">
              <input type="checkbox" checked={p.settings.sound} onChange={(e) => setSound(e.target.checked)} />
              <span>Sound effects</span>
            </label>
          </section>
          <section className="panel">
            <h3>Your data</h3>
            <p className="muted small">Progress lives only in this browser (localStorage). Export to move it between machines.</p>
            <div className="row">
              <button className="btn btn-ghost btn-sm" onClick={download}>Export</button>
              <button className="btn btn-ghost btn-sm" onClick={() => file.current?.click()}>Import</button>
              <button className="btn btn-bad btn-sm" onClick={() => { if (confirm('Reset all Buckshot progress in this browser?')) resetProgress(); }}>Reset</button>
              <input ref={file} type="file" accept="application/json" hidden onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try { importProgress(await f.text()); } catch (err) { alert(String(err)); }
                e.target.value = '';
              }} />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
