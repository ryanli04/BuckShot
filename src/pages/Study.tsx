import { useState } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import { Rich, Tex } from '../components/Rich';
import { useBank } from '../lib/bank';

export default function Study() {
  const { topic } = useParams();
  const { cheatsheets, questions, topicName, loading } = useBank();
  const [q, setQ] = useState('');

  if (loading) return <div className="page"><p className="muted">Loading…</p></div>;

  const count = (id: string) => questions.filter((x) => x.topic === id).length;
  const sheet = cheatsheets.find((c) => c.topic === topic);

  if (!sheet) {
    const needle = q.trim().toLowerCase();
    const list = cheatsheets.filter((c) =>
      !needle || c.title.toLowerCase().includes(needle) ||
      c.sections.some((s) => s.heading.toLowerCase().includes(needle) || s.items.some((i) => i.label.toLowerCase().includes(needle))));
    return (
      <div className="page">
        <header className="page-head">
          <p className="eyebrow">Study</p>
          <h1>Cheat sheets</h1>
          <p className="muted">The formulas and rules of thumb interviewers expect you to pull from memory. Skim, then drill.</p>
          <input className="search" placeholder="Search formulas, e.g. ripple, skin depth, θJA" value={q} onChange={(e) => setQ(e.target.value)} />
        </header>
        <div className="sheet-grid">
          {list.map((c) => (
            <Link key={c.topic} to={`/study/${c.topic}`} className="sheet-card">
              <h3>{c.title}</h3>
              {c.blurb && <p>{c.blurb}</p>}
              <footer>
                <span>
                  {c.sections.reduce((s, x) => s + x.items.length, 0)}{' '}
                  {c.sections.some((x) => x.items.some((i) => i.tex)) ? 'formulas' : 'snippets'}
                </span>
                <span>{count(c.topic)} questions</span>
              </footer>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="page study-layout">
      <aside className="study-nav">
        <Link to="/study" className="back">← All sheets</Link>
        {cheatsheets.map((c) => (
          <NavLink key={c.topic} to={`/study/${c.topic}`} className={({ isActive }) => (isActive ? 'active' : '')}>{c.title}</NavLink>
        ))}
      </aside>
      <article className="sheet">
        <header className="page-head">
          <p className="eyebrow">{topicName(sheet.topic)}</p>
          <h1>{sheet.title}</h1>
          {sheet.blurb && <p className="muted">{sheet.blurb}</p>}
          <div className="row">
            {count(sheet.topic) > 0 && <Link to={`/play/classic?topic=${encodeURIComponent(sheet.topic)}`} className="btn btn-primary">Drill this topic · {count(sheet.topic)}</Link>}
            <Link to={`/bank?topic=${encodeURIComponent(sheet.topic)}`} className="btn btn-ghost">Browse questions</Link>
          </div>
        </header>
        {sheet.sections.map((s) => (
          <section key={s.heading} className="sheet-section">
            <h2>{s.heading}</h2>
            {s.bullets && s.bullets.length > 0 && (
              <ul className="concept-list">
                {s.bullets.map((b, k) => <li key={k}><Rich text={b} /></li>)}
              </ul>
            )}
            <div className="formula-list">
              {s.items.map((it, k) => (
                <div key={k} className="formula">
                  <div className="formula-label">{it.label}</div>
                  {it.tex && <div className="formula-tex"><Tex tex={it.tex} display /></div>}
                  {it.note && <div className="formula-note"><Rich text={it.note} /></div>}
                </div>
              ))}
            </div>
          </section>
        ))}
      </article>
    </div>
  );
}
