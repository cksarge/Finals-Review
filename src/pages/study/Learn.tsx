import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { ModeProps } from '../../modes/types';
import type { Item } from '../../engine/schema';
import { toQuestion, canType, type Question, type TermDirection } from '../../engine/question';
import { QuestionView } from '../../components/QuestionView';
import { useProgress } from '../../store/progress';
import { statKey } from '../../engine/session';
import { Rich } from '../../components/Rich';

const ACTIVE = 7;
const CHECKPOINT = 10;

export default function Learn({ set, ctx, items, options, rec, onFinish }: ModeProps) {
  const dir = (options.direction as TermDirection) ?? 'definition';
  const stage = useRef(new Map<string, number>());
  const waiting = useRef<Item[]>([]);
  const active = useRef<Item[]>([]);
  const done = useRef<Item[]>([]);
  const lastId = useRef<string | null>(null);
  const answered = useRef(0);
  const sinceCheckpoint = useRef<Item[]>([]);
  const [checkpoint, setCheckpoint] = useState(false);
  const [q, setQ] = useState<Question | null>(null);
  const [, force] = useState(0);

  // init once
  useMemo(() => {
    const stats = useProgress.getState().stats;
    for (const it of items) stage.current.set(it.id, (stats[statKey(set.id, it.id)]?.box ?? 0) >= 2 ? 1 : 0);
    active.current = items.slice(0, ACTIVE);
    waiting.current = items.slice(ACTIVE);
  }, [items, set.id]);

  const makeQ = (it: Item): Question => {
    const st = stage.current.get(it.id) ?? 0;
    const prefer = st === 0 ? 'choice' : canType(it) ? 'typed' : 'native';
    return toQuestion(it, ctx, { prefer, direction: dir }) ?? toQuestion(it, ctx, { prefer: 'native', direction: dir })!;
  };

  const next = () => {
    if (!active.current.length) {
      onFinish({
        score: done.current.length, noHighScore: true, win: true,
        headline: 'Everything learned!',
        sub: `You worked through ${done.current.length} items in ${answered.current} answers.`,
      });
      return;
    }
    const pool = active.current.length > 1 ? active.current.filter((i) => i.id !== lastId.current) : active.current;
    // favour lower stages slightly
    const sorted = [...pool].sort((a, b) => (stage.current.get(a.id)! - stage.current.get(b.id)!) + (Math.random() - 0.5) * 1.5);
    const it = sorted[0];
    lastId.current = it.id;
    setQ(makeQ(it));
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { next(); }, []);

  const onSubmit = (correct: boolean) => {
    if (!q) return;
    rec.record(q, correct, 10 + (stage.current.get(q.itemId) ?? 0) * 5);
    answered.current++;
    const it = active.current.find((i) => i.id === q.itemId)!;
    const st = stage.current.get(q.itemId) ?? 0;
    if (correct) {
      const ns = st + 1;
      stage.current.set(q.itemId, ns);
      if (ns >= 2) {
        active.current = active.current.filter((i) => i.id !== q.itemId);
        done.current.push(it);
        sinceCheckpoint.current.push(it);
        const nx = waiting.current.shift();
        if (nx) active.current.push(nx);
      }
    } else {
      stage.current.set(q.itemId, 0);
    }
    force((x) => x + 1);
  };

  const onOverride = () => {
    if (!q) return;
    rec.override(q);
    // treat as correct
    const st = stage.current.get(q.itemId) ?? 0;
    stage.current.set(q.itemId, Math.max(st, 0) + 1);
    if (stage.current.get(q.itemId)! >= 2) {
      const it = active.current.find((i) => i.id === q.itemId);
      if (it) {
        active.current = active.current.filter((i) => i.id !== q.itemId);
        done.current.push(it); sinceCheckpoint.current.push(it);
        const nx = waiting.current.shift();
        if (nx) active.current.push(nx);
      }
    }
    force((x) => x + 1);
  };

  const onContinue = () => {
    if (answered.current % CHECKPOINT === 0 && active.current.length) { setCheckpoint(true); setQ(null); return; }
    next();
  };

  const total = items.length;
  const inProgress = active.current.filter((i) => (stage.current.get(i.id) ?? 0) > 0).length;
  const pctDone = done.current.length / total;
  const pctMid = inProgress / total;

  return (
    <div className="study-wrap">
      <div className="learn-progress">
        <div className="lp-bar">
          <span className="lp-done" style={{ width: `${pctDone * 100}%` }} />
          <span className="lp-mid" style={{ width: `${pctMid * 100}%` }} />
        </div>
        <div className="lp-labels muted small">
          <span><i className="dot lv-mastered" /> {done.current.length} learned</span>
          <span><i className="dot lv-familiar" /> {inProgress} in progress</span>
          <span><i className="dot lv-new" /> {total - done.current.length - inProgress} to go</span>
        </div>
      </div>
      {checkpoint ? (
        <motion.div className="checkpoint" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
          <h2>Checkpoint ✨</h2>
          <p className="muted">{done.current.length} of {total} learned. Here's what you locked in recently:</p>
          <div className="cp-list">
            {sinceCheckpoint.current.length === 0 && <p className="muted">Nothing fully learned yet. That's fine, keep going!</p>}
            {sinceCheckpoint.current.map((it) => {
              const c = toQuestion(it, ctx, { prefer: 'native' });
              return c && <div key={it.id} className="cp-item"><Rich text={it.type === 'term' ? it.term : c.prompt} /><span>→</span><Rich text={it.type === 'term' ? it.definition : c.answerText} /></div>;
            })}
          </div>
          <button className="btn btn-primary btn-lg" autoFocus onClick={() => { sinceCheckpoint.current = []; setCheckpoint(false); next(); }}>Keep going <kbd>↵</kbd></button>
        </motion.div>
      ) : q && (
        <motion.div key={q.key} className="study-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
          <div className="stage-tag">{(stage.current.get(q.itemId) ?? 0) === 0 ? 'Recognize' : 'Recall'}</div>
          <QuestionView q={q} onSubmit={(g) => onSubmit(g.correct)} onContinue={onContinue} onOverride={onOverride} />
        </motion.div>
      )}
    </div>
  );
}
