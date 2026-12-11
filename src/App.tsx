import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { liveStreak, setSound, setStyle, setTheme, useProgress } from './lib/storage';
import { PixelBolt } from './components/Pixel';
import Home from './pages/Home';
import Play from './pages/Play';
import Study from './pages/Study';
import Design from './pages/Design';
import Profile from './pages/Profile';
import BankPage from './pages/BankPage';
import BankPlay from './pages/BankPlay';
import About from './pages/About';
import { Logo } from './components/Logo';

const NAV = [
  ['/play/classic', 'Classic'],
  ['/play/endless', 'Endless'],
  ['/study', 'Study'],
  ['/design', 'Design'],
  ['/bank', 'Bank'],
  ['/profile', 'Profile'],
] as const;

export default function App() {
  const p = useProgress();
  const loc = useLocation();
  const arcade = p.settings.style === 'arcade';
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  useEffect(() => {
    const d = document.documentElement.dataset;
    d.theme = p.settings.theme;
    d.style = p.settings.style;
    d.crt = String(p.settings.style === 'arcade' && p.settings.crt);
  }, [p.settings.theme, p.settings.style, p.settings.crt]);

  return (
    <div className="app">
      <div className="bg-grid" aria-hidden />
      <div className="crt-glass" aria-hidden />
      <header className="topbar">
        <NavLink to="/" className="brand"><Logo /><span>Buck<b>shot</b></span></NavLink>
        <nav>
          {NAV.map(([to, label]) => (
            <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'active' : '')}>{label}</NavLink>
          ))}
        </nav>
        <div className="topbar-right">
          <span className="pill pill-streak" title="Daily streak">⚡ {liveStreak(p)}</span>
          <button className={`icon-btn style-btn ${arcade ? 'on' : ''}`} onClick={() => setStyle(arcade ? 'modern' : 'arcade')} aria-label="Toggle arcade look" title={arcade ? 'Switch to the modern look' : 'Switch to the arcade look'}>
            <PixelBolt on={arcade} size={12} />
          </button>
          <button className="icon-btn" onClick={() => setTheme(p.settings.theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle theme" title="Toggle light/dark">
            {p.settings.theme === 'dark' ? '☀' : '☾'}
          </button>
          <button className="icon-btn" onClick={() => setSound(!p.settings.sound)} aria-label="Toggle sound" title="Toggle sound">
            {p.settings.sound ? '🔊' : '🔇'}
          </button>
        </div>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/play/:mode" element={<Play />} />
          <Route path="/study" element={<Study />} />
          <Route path="/study/:topic" element={<Study />} />
          <Route path="/design" element={<Design />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/bank" element={<BankPage />} />
          <Route path="/bank/:num" element={<BankPlay />} />
          <Route path="/about" element={<About />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      <footer className="footer">
        <span>Buckshot · built for Ryan Li's hardware interview grind</span>
        <NavLink to="/about">About</NavLink>
      </footer>
    </div>
  );
}
