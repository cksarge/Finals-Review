import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useSets } from '../engine/useSets';
import { useSettings } from '../store/settings';
import { sfx } from '../engine/sound';

/**
 * The class library: every class on the site. Each visitor adds the ones they take,
 * and their choice is saved in their own browser.
 */
export function ClassPicker({ onboarding = false }: { onboarding?: boolean }) {
  const sets = useSets();
  const myClasses = useSettings((s) => s.myClasses);
  const toggleClass = useSettings((s) => s.toggleClass);
  const setSettings = useSettings((s) => s.set);
  const nav = useNavigate();
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('all');

  const mine = new Set(myClasses ?? []);
  const subjects = useMemo(() => [...new Set(sets.map((s) => s.subject))].sort(), [sets]);
  const q = query.trim().toLowerCase();
  const visible = sets.filter((s) =>
    (subject === 'all' || s.subject === subject) &&
    (!q || [s.title, s.subject, s.teacher ?? '', s.description ?? ''].join(' ').toLowerCase().includes(q)));

  const count = sets.filter((s) => mine.has(s.id)).length;

  const done = () => {
    setSettings({ myClasses: myClasses ?? [], pickedClasses: true });
    nav('/');
  };

  return (
    <div className="classes">
      {onboarding ? (
        <div className="onboard-head">
          <p className="eyebrow">Welcome 👋</p>
          <h1>Pick your <span className="grad">classes</span></h1>
          <p className="muted">Choose the classes you're studying for. Only you see your picks, and you can change them any time from the Classes tab.</p>
        </div>
      ) : (
        <div className="section-head" style={{ marginTop: 0 }}>
          <div>
            <h1 style={{ marginBottom: '.2em' }}>Class library</h1>
            <p className="muted" style={{ margin: 0 }}>Every class on the site. Add the ones you take.</p>
          </div>
        </div>
      )}

      <div className="items-tools">
        <input className="input" placeholder="Search classes…" value={query} onChange={(e) => setQuery(e.target.value)} />
        {subjects.length > 1 && (
          <div className="chips">
            <button className={`chip ${subject === 'all' ? 'on' : ''}`} onClick={() => setSubject('all')}>All</button>
            {subjects.map((s) => (
              <button key={s} className={`chip ${subject === s ? 'on' : ''}`} onClick={() => setSubject(s)}>{s}</button>
            ))}
          </div>
        )}
      </div>

      <div className="set-grid">
        {visible.map((s, i) => {
          const on = mine.has(s.id);
          return (
            <motion.div key={s.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.03 * i }}>
              <button className={`set-card pick-card ${on ? 'picked' : ''}`} style={{ ['--accent' as string]: s.color ?? '#7c5cff' }}
                onClick={() => { toggleClass(s.id); sfx.click(); }} aria-pressed={on}>
                <div className="set-card-top">
                  <span className="set-icon">{s.icon ?? '📘'}</span>
                  <span className={`pick-check ${on ? 'on' : ''}`}>{on ? '✓' : '+'}</span>
                </div>
                <h3>{s.title}</h3>
                <p className="muted small">
                  {s.subject}{s.teacher && <> · {s.teacher}</>} · {s.items.length} items
                </p>
                {s.description && <p className="set-desc">{s.description}</p>}
                <span className="pick-label">{on ? 'In my classes' : 'Add to my classes'}</span>
              </button>
            </motion.div>
          );
        })}
        {visible.length === 0 && <p className="muted">No classes match.</p>}
      </div>

      <div className="classes-foot">
        <span className="muted">{count} class{count === 1 ? '' : 'es'} selected</span>
        <span className="row-btns" style={{ margin: 0 }}>
          <Link to="/import" className="btn btn-ghost">Import your own set</Link>
          <button className="btn btn-primary btn-lg" onClick={done} disabled={onboarding && count === 0}>
            {onboarding ? 'Start studying' : 'Done'}
          </button>
        </span>
      </div>
    </div>
  );
}

export default function Classes() {
  return <div className="page"><ClassPicker /></div>;
}
