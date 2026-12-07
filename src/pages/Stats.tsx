import { Link } from 'react-router-dom';
import { useProgress, levelInfo, today } from '../store/progress';
import { useSets, useMyClasses } from '../engine/useSets';
import { summarizeSet } from '../engine/mastery';
import { MasteryBar, ProgressRing } from '../components/ProgressRing';
import { BADGES } from '../engine/badges';
import { MODES, modeById } from '../modes/registry';

function Heatmap({ daily }: { daily: Record<string, number> }) {
  const weeks = 18;
  const end = new Date();
  const start = new Date(end);
  start.setDate(end.getDate() - (weeks * 7 - 1) - end.getDay());
  const cells: { d: string; n: number }[] = [];
  for (let i = 0; i < weeks * 7; i++) {
    const dt = new Date(start);
    dt.setDate(start.getDate() + i);
    if (dt > end) break;
    const k = today(dt);
    cells.push({ d: k, n: daily[k] ?? 0 });
  }
  const lvl = (n: number) => (n === 0 ? 0 : n < 10 ? 1 : n < 30 ? 2 : n < 80 ? 3 : 4);
  return (
    <div className="heatmap">
      {cells.map((c) => <span key={c.d} className={`hm hm-${lvl(c.n)}`} title={`${c.d}: ${c.n} answers`} />)}
    </div>
  );
}

export default function Stats() {
  const p = useProgress();
  const sets = useSets();
  const mine = useMyClasses();
  const lv = levelInfo(p.xp);
  const acc = p.totalAnswered ? p.totalCorrect / p.totalAnswered : 0;
  const mastered = Object.values(p.stats).filter((s) => s.box >= 5).length;

  return (
    <div className="page stats">
      <h1>Your stats</h1>
      <div className="stat-tiles">
        <div className="tile"><b>Lv {lv.level}</b><span>{p.xp.toLocaleString()} XP</span></div>
        <div className="tile"><b>🔥 {p.streak.count}</b><span>day streak</span></div>
        <div className="tile"><b>{p.totalAnswered.toLocaleString()}</b><span>answers</span></div>
        <div className="tile"><b>{Math.round(acc * 100)}%</b><span>accuracy</span></div>
        <div className="tile"><b>{mastered}</b><span>items mastered</span></div>
      </div>

      <section className="card-section">
        <h2>Activity</h2>
        <Heatmap daily={p.daily} />
      </section>

      <section className="card-section">
        <h2>Mastery by class</h2>
        {mine.sets.length === 0 && <p className="muted">Add classes from the <Link to="/classes">class library</Link> to track them here.</p>}
        {mine.sets.map((s) => {
          const m = summarizeSet(s, p.stats);
          return (
            <Link to={`/set/${s.id}`} key={s.id} className="stat-set" style={{ ['--accent' as string]: s.color ?? '#7c5cff' }}>
              <ProgressRing value={m.pct} size={44} stroke={5} />
              <span className="stat-set-name">{s.icon} {s.title}</span>
              <span className="stat-set-bar"><MasteryBar counts={m.counts} /></span>
            </Link>
          );
        })}
      </section>

      <section className="card-section">
        <h2>Badges <span className="muted small">{Object.keys(p.badges).length}/{BADGES.length}</span></h2>
        <div className="badge-grid">
          {BADGES.map((b) => (
            <div key={b.id} className={`badge ${p.badges[b.id] ? 'earned' : ''}`} title={b.desc}>
              <span className="badge-icon">{b.icon}</span>
              <b>{b.name}</b>
              <small>{b.desc}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="card-section">
        <h2>Personal bests</h2>
        <div className="hs-table">
          {Object.entries(p.highScores).length === 0 && <p className="muted">Play some games to set records.</p>}
          {Object.entries(p.highScores).map(([k, v]) => {
            const [mid, sid] = k.split(':');
            const m = modeById(mid);
            const s = sets.find((x) => x.id === sid);
            if (!m || !s) return null;
            return <div key={k} className="hs-row"><span>{m.icon} {m.name}</span><span className="muted">{s.title}</span><b>{mid === 'match' ? `${v}s` : v.toLocaleString()}</b></div>;
          })}
        </div>
      </section>

      <section className="card-section">
        <h2>Recent sessions</h2>
        <div className="hs-table">
          {p.history.slice(0, 15).map((h, i) => {
            const m = modeById(h.mode);
            const s = sets.find((x) => x.id === h.setId);
            return (
              <div key={i} className="hs-row">
                <span>{m?.icon} {m?.name ?? h.mode}</span>
                <span className="muted">{s?.title ?? h.setId} · {new Date(h.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
                <b>{h.total ? `${h.correct}/${h.total}` : '—'}</b>
              </div>
            );
          })}
          {p.history.length === 0 && <p className="muted">Nothing yet.</p>}
        </div>
      </section>
      <p className="muted small">Games played: {MODES.filter((m) => m.kind === 'game' && p.modePlays[m.id]).length}/{MODES.filter((m) => m.kind === 'game').length}</p>
    </div>
  );
}
