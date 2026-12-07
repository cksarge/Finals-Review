import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useSet } from '../engine/useSets';
import { modeById } from '../modes/registry';
import type { ModeResult } from '../modes/types';
import { useProgress } from '../store/progress';
import { buildPool } from '../engine/session';
import { makeCtx } from '../engine/question';
import { useRecorder } from '../engine/useRecorder';
import { ResultScreen } from './ResultScreen';
import { BADGES } from '../engine/badges';
import { toast } from '../store/toasts';
import { celebrate } from '../components/celebrate';
import { sfx } from '../engine/sound';
import { NotFound } from './NotFound';

type Phase = 'setup' | 'play' | 'result';

export default function ModeShell() {
  const { setId, modeId } = useParams();
  const set = useSet(setId);
  const mode = modeById(modeId ?? '');
  const unitSel = useProgress((s) => (setId ? s.unitSelection[setId] : undefined));
  const setUnits = useProgress((s) => s.setUnits);
  const [phase, setPhase] = useState<Phase>('setup');
  const [count, setCount] = useState<number>(mode?.defaultCount ?? 0);
  const [options, setOptions] = useState<Record<string, string>>(() =>
    Object.fromEntries((mode?.options ?? []).map((o) => [o.key, o.default])));
  const [drillIds, setDrillIds] = useState<string[] | null>(null);
  const [run, setRun] = useState(0);
  const [result, setResult] = useState<(ModeResult & { isBest: boolean; prevBest?: number }) | null>(null);
  const rec = useRecorder(setId ?? '');

  useEffect(() => { if (setId) useProgress.getState().setLastSet(setId); }, [setId]);
  const startRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (phase !== 'setup') return;
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === 'Enter' && tag !== 'BUTTON' && tag !== 'INPUT' && tag !== 'A') { e.preventDefault(); startRef.current(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [phase]);

  const units = unitSel?.length ? unitSel : set?.units.map((u) => u.id) ?? [];
  const ctx = useMemo(() => (set ? makeCtx(set) : null), [set]);

  const eligibleCount = useMemo(() => {
    if (!set || !mode) return 0;
    const u = new Set(units);
    return set.items.filter((it) => u.has(it.unit) && mode.eligible(it)).length;
  }, [set, mode, units]);

  const items = useMemo(() => {
    if (!set || !mode || phase !== 'play') return [];
    const p = useProgress.getState();
    const weak = mode.weakFirst || options.order === 'weak';
    let pool = buildPool(set, p.stats, p.starred, {
      units, itemIds: drillIds ?? undefined, filter: mode.eligible,
      weakFirst: weak, starredOnly: options.starred === 'starred',
      limit: count || undefined,
    });
    if (options.order === 'set') {
      const idx = new Map(set.items.map((it, i) => [it.id, i]));
      pool = [...pool].sort((a, b) => idx.get(a.id)! - idx.get(b.id)!);
    }
    return pool;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [set, mode, phase, run]);

  if (!set || !mode || !ctx) return <NotFound what={!set ? 'set' : 'mode'} />;

  const start = () => {
    if (eligibleCount < mode.minItems && !drillIds) return;
    rec.reset();
    setResult(null);
    setRun((r) => r + 1);
    setPhase('play');
    sfx.click();
  };

  startRef.current = start;

  const finish = (r: ModeResult) => {
    const p = useProgress.getState();
    const { isBest, prevBest } = p.finishSession(
      { at: Date.now(), mode: mode.id, setId: set.id, score: r.score, correct: rec.correct, total: rec.total },
      r.noHighScore ? undefined : `${mode.id}:${set.id}`,
      r.higherIsBetter ?? true,
    );
    setResult({ ...r, isBest: isBest && !r.noHighScore, prevBest });
    setPhase('result');
    if (r.win || isBest) { celebrate('big'); sfx.win(); }
    // badges
    setTimeout(() => {
      for (const b of BADGES) {
        const st = useProgress.getState();
        if (!st.badges[b.id] && b.check(st) && st.awardBadge(b.id)) {
          toast({ icon: b.icon, title: `Badge: ${b.name}`, body: b.desc, tone: 'gold' });
          sfx.levelUp();
        }
      }
    }, 700);
  };

  const Comp = mode.component;
  const accent = set.color ?? '#7c5cff';

  if (phase === 'play') {
    return (
      <div className={`play play-${mode.kind}`} style={{ ['--accent' as string]: accent }}>
        <div className="play-bar">
          <button className="icon-btn" onClick={() => setPhase('setup')} title="Quit (back to setup)">✕</button>
          <div className="play-title"><span>{mode.icon}</span> {mode.name} <span className="muted">· {set.title}</span></div>
          <div className="play-xp">+{rec.xp} XP</div>
        </div>
        <Suspense fallback={<div className="loading">Loading…</div>}>
          <Comp key={run} set={set} ctx={ctx} items={items} options={options} rec={rec} onFinish={finish} />
        </Suspense>
      </div>
    );
  }

  if (phase === 'result' && result) {
    return (
      <ResultScreen set={set} mode={mode} result={result} rec={rec}
        onAgain={() => { setDrillIds(null); start(); }}
        onDrill={(ids) => { setDrillIds(ids); setCount(0); setRun((r) => r + 1); rec.reset(); setPhase('play'); }}
        onSetup={() => setPhase('setup')}
      />
    );
  }

  const toggleUnit = (id: string) => {
    const cur = new Set(units);
    if (cur.has(id)) { if (cur.size > 1) cur.delete(id); } else cur.add(id);
    setUnits(set.id, set.units.map((u) => u.id).filter((u) => cur.has(u)));
    setDrillIds(null);
    sfx.click();
  };

  const enough = eligibleCount >= mode.minItems;

  return (
    <div className="page setup" style={{ ['--accent' as string]: accent }}>
      <Link to={`/set/${set.id}`} className="back">← {set.title}</Link>
      <motion.div className="setup-card" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <div className="setup-hero" style={{ background: `linear-gradient(135deg, ${mode.hue[0]}, ${mode.hue[1]})` }}>
          <span className="setup-icon">{mode.icon}</span>
          <div>
            <h1>{mode.name}</h1>
            <p>{mode.description}</p>
          </div>
        </div>
        <div className="setup-body">
          <div className="field">
            <label>Units</label>
            <div className="chips">
              {set.units.map((u) => (
                <button key={u.id} className={`chip ${units.includes(u.id) ? 'on' : ''}`} onClick={() => toggleUnit(u.id)}>{u.title}</button>
              ))}
              {set.units.length > 1 && (
                <button className="chip chip-ghost" onClick={() => setUnits(set.id, set.units.map((u) => u.id))}>Select all</button>
              )}
            </div>
          </div>
          {mode.counts && (
            <div className="field">
              <label>Questions</label>
              <div className="chips">
                {mode.counts.map((c) => (
                  <button key={c} className={`chip ${count === c ? 'on' : ''}`} onClick={() => setCount(c)}>{c === 0 ? `All (${eligibleCount})` : c}</button>
                ))}
              </div>
            </div>
          )}
          {mode.options?.map((o) => (
            <div className="field" key={o.key}>
              <label>{o.label}</label>
              <div className="chips">
                {o.choices.map((c) => (
                  <button key={c.value} className={`chip ${options[o.key] === c.value ? 'on' : ''}`}
                    onClick={() => setOptions({ ...options, [o.key]: c.value })}>{c.label}</button>
                ))}
              </div>
            </div>
          ))}
          <div className="setup-foot">
            <span className="muted">{eligibleCount} eligible item{eligibleCount === 1 ? '' : 's'}{!enough && ` · ${mode.needsMsg ?? `needs ${mode.minItems}+`}`}</span>
            <button className="btn btn-primary btn-xl" disabled={!enough} onClick={start} autoFocus>
              {mode.kind === 'game' ? 'Play' : 'Start'} <kbd>↵</kbd>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
