import { Link } from 'react-router-dom';
import { HighScores } from '../components/HighScores';
import { PixelLogo } from '../components/Pixel';
import { useBank } from '../lib/bank';
import { sfx } from '../lib/sound';
import { liveStreak, useProgress } from '../lib/storage';

const MODES = [
  { to: '/play/classic', title: 'Classic', tag: '5, 10 or 20 questions, 3 lives. Max score.', icon: '⏱', cls: 'm-classic' },
  { to: '/play/endless', title: 'Endless', tag: 'No lives. Keep answering until you call it.', icon: '∞', cls: 'm-endless' },
  { to: '/study', title: 'Study', tag: 'Cheat sheets with the formulas that matter.', icon: '∑', cls: 'm-study' },
  { to: '/design', title: 'Design interview', tag: "Explain it like you're in the room.", icon: '✎', cls: 'm-design' },
  { to: '/bank', title: 'Question bank', tag: 'Every question, numbered. Click and go.', icon: '#', cls: 'm-bank' },
  { to: '/profile', title: 'Profile', tag: 'Accuracy by topic, bests, weak spots.', icon: '◉', cls: 'm-profile' },
];

export default function Home() {
  const { questions, topics, loading } = useBank();
  const p = useProgress();
  const answered = Object.values(p.attempts).reduce((s, a) => s + a.seen, 0);
  const correct = Object.values(p.attempts).reduce((s, a) => s + a.correct, 0);
  const arcade = p.settings.style === 'arcade';

  return (
    <div className="page home">
      <section className="hero">
        {arcade ? (
          <div className="hero-text">
            <p className="eyebrow">1 player · EE interview prep</p>
            <div className="title-lockup">
              <PixelLogo size={72} />
              <h1 className="arcade-title">Buck<span className="glow">shot</span></h1>
            </div>
            <p className="insert-coin">Insert coin</p>
            <p className="lede">
              Rapid-fire reps on bucks, boosts, MOSFET losses, decoupling, stackups, and bring-up debugging.
              Tuned for hardware systems integration and validation interviews.
            </p>
            <div className="row">
              <Link to="/play/classic" className="btn btn-primary btn-lg" onClick={sfx.start}>▶ Press start</Link>
              <Link to="/play/endless" className="btn btn-ghost btn-lg" onClick={sfx.start}>Endless</Link>
            </div>
          </div>
        ) : (
          <div className="hero-text">
            <p className="eyebrow">EE interview prep · power electronics · PCB · validation</p>
            <h1>Load up on <span className="glow">Buck</span>shot.</h1>
            <p className="lede">
              Rapid-fire reps on bucks, boosts, MOSFET losses, decoupling, stackups, and bring-up debugging.
              Tuned for hardware systems integration and validation interviews.
            </p>
            <div className="row">
              <Link to="/play/classic" className="btn btn-primary btn-lg">Start a Classic run</Link>
              <Link to="/play/endless" className="btn btn-ghost btn-lg">Go Endless</Link>
            </div>
          </div>
        )}
        <div className="hero-scope" aria-hidden>
          <svg viewBox="0 0 320 180">
            <defs>
              <pattern id="g" width="32" height="30" patternUnits="userSpaceOnUse">
                <path d="M32 0H0V30" fill="none" stroke="currentColor" strokeOpacity=".12" />
              </pattern>
            </defs>
            <rect width="320" height="180" fill="url(#g)" />
            <path className="trace t1" d="M0 120 H40 V50 H90 V120 H140 V50 H190 V120 H240 V50 H290 V120 H320" />
            <path className="trace t2" d="M0 100 L40 70 L90 110 L140 70 L190 110 L240 70 L290 110 L320 85" />
          </svg>
          <div className="scope-labels"><span>CH1 V<sub>SW</sub></span><span>CH2 I<sub>L</sub></span></div>
        </div>
      </section>

      <section className="stats-strip">
        <div><b>{loading ? '…' : questions.length}</b><span>questions</span></div>
        <div><b>{topics.length}</b><span>topics</span></div>
        <div><b>{answered ? Math.round((100 * correct) / answered) + '%' : '—'}</b><span>accuracy</span></div>
        <div><b>{p.best.classic}</b><span>best classic</span></div>
        <div><b>⚡ {liveStreak(p)}</b><span>day streak</span></div>
      </section>

      {arcade && (
        <section className="panel screen">
          <HighScores runs={p.runs} />
        </section>
      )}

      <section className="mode-grid">
        {MODES.map((m) => (
          <Link key={m.to} to={m.to} className={`mode-card ${m.cls}`}>
            <span className="mode-icon">{m.icon}</span>
            <h3>{m.title}</h3>
            <p>{m.tag}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
