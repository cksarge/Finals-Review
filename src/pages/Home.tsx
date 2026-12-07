import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useMyClasses } from '../engine/useSets';
import { ClassPicker } from './Classes';
import { useProgress, levelInfo, today } from '../store/progress';
import { summarizeSet, daysUntil } from '../engine/mastery';
import { ProgressRing, MasteryBar } from '../components/ProgressRing';
import { MODES } from '../modes/registry';
import { bundledErrors } from '../engine/loadSets';

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Burning the midnight oil';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function Home() {
  const { chosen, sets } = useMyClasses();
  const stats = useProgress((s) => s.stats);
  const xp = useProgress((s) => s.xp);
  const daily = useProgress((s) => s.daily);
  const lastSetId = useProgress((s) => s.lastSetId);
  const lv = levelInfo(xp);
  const last = sets.find((s) => s.id === lastSetId) ?? sets[0];
  const games = MODES.filter((m) => m.kind === 'game');
  const dayIdx = Math.floor(Date.now() / 86400000);
  const gotd = games[dayIdx % games.length];
  const todayCount = daily[today()] ?? 0;
  const upcoming = sets
    .map((s) => ({ s, d: daysUntil(s.examDate) }))
    .filter((x) => x.d !== null && x.d >= 0)
    .sort((a, b) => a.d! - b.d!);

  if (!chosen) return <div className="page"><ClassPicker onboarding /></div>;

  return (
    <div className="page home">
      {bundledErrors.length > 0 && (
        <div className="banner bad">
          <b>Some question sets failed validation and were skipped:</b>
          {bundledErrors.map((e) => <div key={e.file}><code>{e.file}</code>: {e.messages.slice(0, 3).join('; ')}</div>)}
        </div>
      )}
      <section className="hero">
        <motion.div className="hero-main" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <p className="eyebrow">{greeting()}</p>
          <h1>Let's get you <span className="grad">exam-ready.</span></h1>
          <p className="muted">
            {todayCount > 0 ? `You've answered ${todayCount} question${todayCount === 1 ? '' : 's'} today. Nice.` : 'No questions answered yet today. A quick round keeps your streak alive.'}
          </p>
          <div className="hero-actions">
            {last && <Link className="btn btn-primary btn-lg" to={`/set/${last.id}/play/learn`}>Continue: {last.title}</Link>}
            {last && <Link className="btn btn-lg" to={`/set/${last.id}/play/${gotd.id}`}>{gotd.icon} Game of the day: {gotd.name}</Link>}
            {!last && <Link className="btn btn-primary btn-lg" to="/classes">Pick your classes</Link>}
          </div>
        </motion.div>
        <motion.div className="hero-side" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }}>
          <div className="level-card">
            <ProgressRing value={lv.pct} size={92} stroke={9} label={`${lv.level}`} color="url(#lvgrad)" />
            <svg width="0" height="0"><defs><linearGradient id="lvgrad"><stop offset="0" stopColor="#7c5cff" /><stop offset="1" stopColor="#22d3ee" /></linearGradient></defs></svg>
            <div>
              <div className="eyebrow">Level {lv.level}</div>
              <b>{xp.toLocaleString()} XP</b>
              <div className="muted small">{lv.need - lv.into} XP to level {lv.level + 1}</div>
            </div>
          </div>
          {upcoming.length > 0 && (
            <div className="exam-list">
              {upcoming.slice(0, 3).map(({ s, d }) => (
                <Link key={s.id} to={`/set/${s.id}`} className="exam-row">
                  <span>{s.icon ?? '📘'} {s.title}</span>
                  <b className={d! <= 3 ? 'urgent' : ''}>{d === 0 ? 'Today!' : `${d}d`}</b>
                </Link>
              ))}
            </div>
          )}
        </motion.div>
      </section>

      <div className="section-head">
        <h2>Your classes</h2>
        <Link to="/classes" className="btn btn-ghost btn-sm">Edit classes</Link>
      </div>
      <div className="set-grid">
        {sets.map((s, i) => {
          const m = summarizeSet(s, stats);
          const d = daysUntil(s.examDate);
          return (
            <motion.div key={s.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 * i }}>
              <Link to={`/set/${s.id}`} className="set-card" style={{ ['--accent' as string]: s.color ?? '#7c5cff' }}>
                <div className="set-card-top">
                  <span className="set-icon">{s.icon ?? '📘'}</span>
                  <ProgressRing value={m.pct} size={52} stroke={5} />
                </div>
                <h3>{s.title}</h3>
                <p className="muted small">{s.subject}{s.teacher && <> · {s.teacher}</>} · {s.items.length} items · {s.units.length} units</p>
                {s.description && <p className="set-desc">{s.description}</p>}
                <MasteryBar counts={m.counts} />
                <div className="set-card-foot">
                  <span>{m.counts.mastered} mastered</span>
                  {d !== null && d >= 0 && <span className={`tag ${d <= 3 ? 'tag-bad' : ''}`}>Exam in {d}d</span>}
                  {'imported' in s && s.imported && <span className="tag">Imported</span>}
                </div>
              </Link>
            </motion.div>
          );
        })}
        <Link to="/classes" className="set-card set-card-add">
          <span className="add-plus">+</span>
          <b>Add classes</b>
          <span className="muted small">Browse every class in the library</span>
        </Link>
      </div>
    </div>
  );
}
