import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { ModeProps } from '../../modes/types';
import { makeSupply } from '../../engine/supply';
import type { Question } from '../../engine/question';
import { QuestionView } from '../../components/QuestionView';
import { HudItem, Countdown } from '../../components/GameKit';
import { sfx } from '../../engine/sound';

const LAPS: Record<string, number> = { easy: 16, normal: 10, hard: 6.5 }; // rival seconds per checkpoint

export default function GapRacer({ ctx, items, options, rec, onFinish }: ModeProps) {
  const supply = useMemo(() => makeSupply(items, ctx, { prefer: 'typed', direction: 'definition' }), [items, ctx]);
  const N = Math.min(10, Math.max(5, items.length));
  const perStep = LAPS[options.rival ?? 'normal'] ?? 10;
  const [q, setQ] = useState<Question>(() => supply.next());
  const [started, setStarted] = useState(false);
  const [mine, setMine] = useState(0);
  const [rival, setRival] = useState(0);
  const [boost, setBoost] = useState(false);
  const st = useRef({ t0: 0, over: false, mine: 0, score: 0, wrong: 0 });

  const end = (won: boolean) => {
    if (st.current.over) return;
    st.current.over = true;
    const secs = (performance.now() - st.current.t0) / 1000;
    if (won) { sfx.win(); } else sfx.lose();
    const score = st.current.score + (won ? 1000 + Math.max(0, Math.round((N * perStep - secs) * 20)) : 0);
    setTimeout(() => onFinish({
      score, win: won,
      headline: won ? '🏁 You win the race!' : 'The rival crossed first',
      sub: `${st.current.mine}/${N} checkpoints in ${secs.toFixed(1)}s`,
      stats: [{ label: 'Race time', value: `${secs.toFixed(1)}s` }, { label: 'Misses', value: String(st.current.wrong) }],
    }), 700);
  };

  useEffect(() => {
    if (!started) return;
    st.current.t0 = performance.now();
    const t = setInterval(() => {
      const r = (performance.now() - st.current.t0) / 1000 / (N * perStep);
      setRival(Math.min(1, r));
      if (r >= 1) { clearInterval(t); end(false); }
    }, 60);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started]);

  const onSubmit = (ok: boolean) => {
    if (st.current.over) return;
    rec.record(q, ok, 12);
    if (ok) {
      st.current.mine++;
      st.current.score += 150;
      setMine(st.current.mine);
      setBoost(true); setTimeout(() => setBoost(false), 500);
      if (st.current.mine >= N) { end(true); return; }
      setTimeout(() => { if (!st.current.over) setQ(supply.next()); }, 550);
    } else {
      st.current.wrong++;
      supply.requeue(q.itemId);
    }
  };

  const pos = (p: number) => `${6 + p * 88}%`;

  return (
    <div className="game study-wrap" style={{ maxWidth: 900 }}>
      <div className="hud">
        <HudItem label="Checkpoints" big>{mine}/{N}</HudItem>
        <div className="hud-spacer" />
        <span className="muted small">Each right answer moves you forward. Wrong answers cost you time.</span>
      </div>
      <div className="track">
        <div className="finish-line" />
        <div className="lane"><span className="lane-label">You</span>
          <motion.div className="car" style={{ left: pos(mine / N) }} animate={boost ? { scale: [1, 1.25, 1] } : {}}>🏎️</motion.div>
        </div>
        <div className="lane"><span className="lane-label">Rival</span>
          <div className="car" style={{ left: pos(rival), transition: 'left .1s linear' }}>🚙</div>
        </div>
      </div>
      <div className="study-card" style={{ position: 'relative', minHeight: 260 }}>
        <QuestionView key={q.key + (started ? "-go" : "")} q={q} autoFocus={started} onSubmit={(g) => onSubmit(g.correct)}
          onContinue={() => setQ(supply.next())} onOverride={() => { rec.override(q); st.current.wrong--; st.current.mine++; setMine(st.current.mine); if (st.current.mine >= N) end(true); }} />
        {!started && <Countdown onDone={() => setStarted(true)} />}
      </div>
    </div>
  );
}
