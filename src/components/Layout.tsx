import { NavLink, Link, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useProgress, levelInfo, today } from '../store/progress';
import { useSettings } from '../store/settings';
import { Toasts } from './Toasts';

export function Layout({ children }: { children: ReactNode }) {
  const xp = useProgress((s) => s.xp);
  const streak = useProgress((s) => s.streak);
  const { theme, sound, set } = useSettings();
  const lv = levelInfo(xp);
  const { pathname } = useLocation();
  const playing = pathname.includes('/play/');
  const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
  const streakAlive = streak.last === today() || streak.last === today(yesterday);
  const studiedToday = streak.last === today();

  return (
    <div className={`app ${playing ? 'is-playing' : ''}`}>
      <header className="topbar">
        <Link to="/" className="logo">
          <span className="logo-mark">◆</span>
          <span className="logo-text">Final<b>Review</b></span>
        </Link>
        <nav className="nav">
          <NavLink to="/" end>Home</NavLink>
          <NavLink to="/classes">Classes</NavLink>
          <NavLink to="/stats">Stats</NavLink>
          <NavLink to="/import">Import</NavLink>
          <NavLink to="/settings">Settings</NavLink>
        </nav>
        <div className="topbar-right">
          <div className={`streak-chip ${studiedToday ? 'hot' : ''}`} title={studiedToday ? 'Studied today' : 'Study today to keep your streak'}>
            🔥 {streakAlive ? streak.count : 0}
          </div>
          <div className="level-chip" title={`${lv.into} / ${lv.need} XP to next level`}>
            <span className="lvl">Lv {lv.level}</span>
            <span className="lvl-bar"><span style={{ width: `${lv.pct * 100}%` }} /></span>
          </div>
          <button className="icon-btn" onClick={() => set({ sound: !sound })} title={sound ? 'Mute' : 'Unmute'}>{sound ? '🔊' : '🔇'}</button>
          <button className="icon-btn" onClick={() => set({ theme: theme === 'dark' ? 'light' : 'dark' })} title="Toggle theme">{theme === 'dark' ? '☀️' : '🌙'}</button>
        </div>
      </header>
      <main className="main">{children}</main>
      <nav className="mobile-nav">
        <NavLink to="/" end><span>🏠</span>Home</NavLink>
        <NavLink to="/classes"><span>📚</span>Classes</NavLink>
        <NavLink to="/stats"><span>📊</span>Stats</NavLink>
        <NavLink to="/import"><span>📥</span>Import</NavLink>
        <NavLink to="/settings"><span>⚙️</span>Settings</NavLink>
      </nav>
      <Toasts />
    </div>
  );
}
