import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useSet } from '../engine/useSets';
import { useProgress } from '../store/progress';
import { useSettings } from '../store/settings';
import { summarize, daysUntil } from '../engine/mastery';
import { ProgressRing, MasteryBar } from '../components/ProgressRing';
import { MODES } from '../modes/registry';
import { asCard } from '../engine/question';
import { Rich } from '../components/Rich';
import { statKey } from '../engine/session';
import { level } from '../engine/srs';
import { NotFound } from './NotFound';
import type { ModeDef } from '../modes/types';

const TYPE_LABEL: Record<string, string> = {
  term: 'Term', mcq: 'Multiple choice', multi: 'Select all', tf: 'True/false', short: 'Short answer',
  numeric: 'Numeric', order: 'Ordering', cloze: 'Fill-in',
};

export function SetHub() {
  const { setId } = useParams();
  const set = useSet(setId);
  const stats = useProgress((s) => s.stats);
  const starred = useProgress((s) => s.starred);
  const highScores = useProgress((s) => s.highScores);
  const unitSel = useProgress((s) => (setId ? s.unitSelection[setId] : undefined));
  const { setUnits, toggleStar, resetSet } = useProgress.getState();
  const inMine = useSettings((s) => !!setId && (s.myClasses ?? []).includes(setId));
  const toggleClass = useSettings((s) => s.toggleClass);
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [showItems, setShowItems] = useState(false);

  const units = useMemo(() => (unitSel?.length ? unitSel : set?.units.map((u) => u.id) ?? []), [unitSel, set]);
  const selItems = useMemo(() => set?.items.filter((i) => units.includes(i.unit)) ?? [], [set, units]);

  if (!set) return <NotFound what="set" />;
  const overall = summarize(set.id, set.items, stats);
  const d = daysUntil(set.examDate);
  const accent = set.color ?? '#7c5cff';

  const toggleUnit = (id: string) => {
    const cur = new Set(units);
    if (cur.has(id)) { if (cur.size > 1) cur.delete(id); } else cur.add(id);
    setUnits(set.id, set.units.map((u) => u.id).filter((u) => cur.has(u)));
  };

  const modeCard = (m: ModeDef, i: number) => {
    const n = selItems.filter(m.eligible).length;
    const ok = n >= m.minItems;
    const best = highScores[`${m.id}:${set.id}`];
    const inner = (
      <>
        <div className="mode-icon">{m.icon}</div>
        <div className="mode-text">
          <b>{m.name}</b>
          <span>{ok ? m.tagline : (m.needsMsg ?? `Needs ${m.minItems}+ items`)}</span>
        </div>
        {best !== undefined && m.kind === 'game' && <span className="mode-best" title="Personal best">🏅 {m.id === 'match' ? `${best}s` : best.toLocaleString()}</span>}
      </>
    );
    return (
      <motion.div key={m.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.03 * i }}>
        {ok ? (
          <Link to={`/set/${set.id}/play/${m.id}`} className={`mode-card mode-${m.kind}`} style={{ ['--g1' as string]: m.hue[0], ['--g2' as string]: m.hue[1] }}>{inner}</Link>
        ) : (
          <div className={`mode-card mode-${m.kind} disabled`} style={{ ['--g1' as string]: m.hue[0], ['--g2' as string]: m.hue[1] }}>{inner}</div>
        )}
      </motion.div>
    );
  };

  const q = query.trim().toLowerCase();
  const visible = set.items.filter((it) => {
    if (levelFilter === 'starred' && !starred[statKey(set.id, it.id)]) return false;
    if (levelFilter !== 'all' && levelFilter !== 'starred' && level(stats[statKey(set.id, it.id)]) !== levelFilter) return false;
    if (!q) return true;
    const c = asCard(it);
    return (c.front + ' ' + c.back).toLowerCase().includes(q);
  });

  return (
    <div className="page hub" style={{ ['--accent' as string]: accent }}>
      <Link to="/" className="back">← Home</Link>
      <header className="hub-head">
        <div className="hub-icon">{set.icon ?? '📘'}</div>
        <div className="hub-title">
          <p className="eyebrow">{set.subject}{set.teacher && <> · {set.teacher}</>}{d !== null && d >= 0 && <> · <span className={d <= 3 ? 'urgent' : ''}>exam {d === 0 ? 'today' : `in ${d} day${d === 1 ? '' : 's'}`}</span></>}</p>
          <h1>{set.title}</h1>
          {set.description && <p className="muted">{set.description}</p>}
          <button className={`btn btn-sm ${inMine ? 'btn-ghost' : 'btn-primary'}`} style={{ marginTop: '.8rem' }} onClick={() => toggleClass(set.id)}>
            {inMine ? '✓ In my classes' : '+ Add to my classes'}
          </button>
        </div>
        <div className="hub-ring">
          <ProgressRing value={overall.pct} size={96} stroke={9} />
          <span className="muted small">{overall.counts.mastered}/{overall.total} mastered</span>
        </div>
      </header>

      <section className="units">
        <div className="section-head">
          <h2>Units <span className="muted small">— pick what to study</span></h2>
          {set.units.length > 1 && <button className="btn btn-ghost btn-sm" onClick={() => setUnits(set.id, set.units.map((u) => u.id))}>Select all</button>}
        </div>
        <div className="unit-list">
          {set.units.map((u) => {
            const its = set.items.filter((i) => i.unit === u.id);
            const m = summarize(set.id, its, stats);
            const on = units.includes(u.id);
            return (
              <button key={u.id} className={`unit-row ${on ? 'on' : ''}`} onClick={() => toggleUnit(u.id)}>
                <span className="check">{on ? '✓' : ''}</span>
                <span className="unit-name">{u.title}<small>{its.length} items</small></span>
                <span className="unit-bar"><MasteryBar counts={m.counts} /></span>
                <span className="unit-pct">{Math.round(m.pct * 100)}%</span>
              </button>
            );
          })}
        </div>
        <div className="legend">
          <span><i className="m-mastered" /> Mastered</span><span><i className="m-familiar" /> Familiar</span>
          <span><i className="m-learning" /> Learning</span><span><i className="m-new" /> New</span>
        </div>
      </section>

      <section>
        <div className="section-head"><h2>Study</h2></div>
        <div className="mode-grid">{MODES.filter((m) => m.kind === 'study').map(modeCard)}</div>
      </section>

      <section>
        <div className="section-head"><h2>Games</h2><span className="muted small">Every answer counts toward mastery.</span></div>
        <div className="mode-grid games">{MODES.filter((m) => m.kind === 'game').map(modeCard)}</div>
      </section>

      <section className="items">
        <div className="section-head">
          <h2>All items <span className="muted small">({set.items.length})</span></h2>
          <button className="btn btn-ghost btn-sm" onClick={() => setShowItems(!showItems)}>{showItems ? 'Hide' : 'Show'}</button>
        </div>
        {showItems && (
          <>
            <div className="items-tools">
              <input className="input" placeholder="Search items…" value={query} onChange={(e) => setQuery(e.target.value)} />
              <div className="chips">
                {['all', 'starred', 'new', 'learning', 'familiar', 'mastered'].map((l) => (
                  <button key={l} className={`chip ${levelFilter === l ? 'on' : ''}`} onClick={() => setLevelFilter(l)}>{l[0].toUpperCase() + l.slice(1)}</button>
                ))}
              </div>
            </div>
            <div className="item-list">
              {visible.map((it) => {
                const c = asCard(it);
                const k = statKey(set.id, it.id);
                const lv = level(stats[k]);
                return (
                  <div className="item-row" key={it.id}>
                    <span className={`dot lv-${lv}`} title={lv} />
                    <div className="item-front"><Rich text={c.front} /></div>
                    <div className="item-back"><Rich text={c.back} /></div>
                    <span className="tag">{TYPE_LABEL[it.type]}</span>
                    <button className={`star ${starred[k] ? 'on' : ''}`} onClick={() => toggleStar(set.id, it.id)} title="Star">★</button>
                  </div>
                );
              })}
              {visible.length === 0 && <p className="muted">No items match.</p>}
            </div>
            <button className="btn btn-ghost btn-sm danger" onClick={() => { if (confirm(`Reset all progress for ${set.title}?`)) resetSet(set.id); }}>Reset progress for this set</button>
          </>
        )}
      </section>
    </div>
  );
}
