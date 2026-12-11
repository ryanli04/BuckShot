import { Link } from 'react-router-dom';
import { useBank } from '../lib/bank';

export default function About() {
  const { questions, topics } = useBank();
  return (
    <div className="page prose">
      <header className="page-head">
        <p className="eyebrow">About</p>
        <h1>Why Buckshot exists</h1>
      </header>
      <p>
        Buckshot is a personal practice game for electrical engineering interviews, focused on <b>power electronics</b> and{' '}
        <b>PCB design</b>, aimed at intern and new-grad hardware <b>systems integration and validation</b> roles at places like Apple and Tesla.
        Short, scored runs make it easy to get a few reps in between other things, and your misses show which topics to study next.
      </p>
      <h2>How to use it</h2>
      <ul>
        <li><Link to="/study">Study</Link> a cheat sheet until the formulas feel obvious.</li>
        <li>Run <Link to="/play/classic">Classic</Link> for a quick scored set with three lives, or <Link to="/play/endless">Endless</Link> for as long as you like, with no lives to lose.</li>
        <li>Use <Link to="/design">Design interview</Link> to practice the open-ended "walk me through it" questions out loud.</li>
        <li>Check <Link to="/profile">Profile</Link> for weak topics, then drill them from the <Link to="/bank">Question bank</Link>.</li>
      </ul>
      <h2>Answering</h2>
      <ul>
        <li>Multiple choice: click, or press <kbd>1</kbd>–<kbd>4</kbd> / <kbd>A</kbd>–<kbd>D</kbd>.</li>
        <li>Numeric: type a number in the units shown. SI prefixes work (<code>4.7k</code>, <code>220n</code>, <code>2u2</code>). Each question has a tolerance.</li>
        <li>Open: think or type your answer, reveal the model answer, then check the key points you hit.</li>
        <li>Figures: click any circuit or waveform to zoom; <kbd>Esc</kbd> closes it.</li>
      </ul>
      <h2>Look and feel</h2>
      <p>
        The arcade look is the default. Switch to the modern look, turn the CRT scanlines off, or change colors and sound under{' '}
        <Link to="/profile">Profile → Settings</Link>. Question text, formulas and figures always use a plain, readable font.
      </p>
      <h2>Your data</h2>
      <p>No accounts, no server. Scores, streaks and accuracy are stored in this browser's localStorage. Export or import them from the Profile page.</p>
      <p className="muted">Current bank: {questions.length} questions across {topics.length} topics.</p>
      <p className="muted small">
        Pixel font: Press Start 2P by CodeMan38, licensed under the{' '}
        <a href="https://openfontlicense.org/" target="_blank" rel="noreferrer">SIL Open Font License 1.1</a>, bundled with the site.
      </p>
    </div>
  );
}
