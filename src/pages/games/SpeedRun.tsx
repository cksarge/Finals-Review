import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ModeProps } from '../../modes/types';
import { makeSupply } from '../../engine/supply';
import type { Question } from '../../engine/question';
import { Rich } from '../../components/Rich';
import { HudItem, Countdown, useFloaters } from '../../components/GameKit';
import { sfx } from '../../engine/sound';

export default function SpeedRun({ ctx, items, options, rec, onFinish }: ModeProps) {
  const total = Number(options.secs ?? 60);
  const supply = useMemo(() => makeSupply(items, ctx, { prefer: 'choice', direction: 'mixed' }, null), [items, ctx]);
  const [q, setQ] = useState<Question>(() => supply.next());
  const [started, setStarted] = useState(false);
  const [left, setLeft] = useState(total);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [flash, setFlash] = useState<{ pick: number; ok: boolean } | null>(null);
  const [penalty, setPenalty] = useState(false);
  const st = useRef({ end: 0, over: false, answered: 0, right: 0, best: 0, score: 0 });
  const floaters = useFloaters();
  const mult = Math.min(5, 1 + Math.floor(streak / 3));

  useEffect(() => {
    if (!started) return;
    st.current.end = performance.now() + total * 1000;
    const t = setInterval(() => {
      const l = (st.current.end - performance.now()) / 1000;
      setLeft(Math.max(0, l));
      if (l <= 0 && !st.current.over) {
        st.current.over = true;
        clearInterval(t);
        const s = st.current;
        onFinish({
          score: s.score, win: s.right >= 10,
          headline: "Time's up!", sub: `${s.right} correct out of ${s.answered} in ${total} seconds`,
          stats: [{ label: 'Best streak', value: String(s.best) }, { label: 'Per minute', value: (s.right / (total / 60)).toFixed(1) }],
        });
      }
    }, 50);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started]);

  const answer = (i: number) => {
    if (!started || flash || st.current.over) return;
    const ok = q.correct!.includes(i);
    st.current.answered++;
    rec.record(q, ok, 8 + mult * 2);
    setFlash({ pick: i, ok });
    if (ok) {
      const pts = 100 * mult;
      st.current.right++;
      st.current.score += pts;
      setScore(st.current.score);
      setStreak((s) => { st.current.best = Math.max(st.current.best, s + 1); return s + 1; });
      sfx.correct();
      if ((streak + 1) % 3 === 0) sfx.combo(streak + 1);
      floaters.add(window.innerWidth / 2 - 40, 120, `+${pts}`);
    } else {
      st.current.end -= 3000;
      setStreak(0);
      setPenalty(true); setTimeout(() => setPenalty(false), 600);
      sfx.wrong();
      supply.requeue(q.itemId, 4);
    }
    setTimeout(() => { setFlash(null); setQ(supply.next()); }, ok ? 260 : 900);
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => { const n = Number(e.key); if (n >= 1 && n <= (q.choices?.length ?? 0)) answer(n - 1); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  return (
    <div className="game study-wrap">
      {floaters.node}
      <div className="speed-top">
        <div className={`speed-clock ${left < 10 ? 'low' : ''}`}>{left.toFixed(1)}</div>
        <AnimatePresence>{penalty && <motion.span initial={{ opacity: 0, y: 0 }} animate={{ opacity: 1, y: -10 }} exit={{ opacity: 0 }} style={{ color: 'var(--bad)', fontWeight: 800 }}>−3s</motion.span>}</AnimatePresence>
        <div className="hud-spacer" style={{ flex: 1 }} />
        <HudItem label="Score" big>{score.toLocaleString()}</HudItem>
        <motion.div key={mult} className="mult" initial={{ scale: 1.6 }} animate={{ scale: 1 }}>×{mult}</motion.div>
      </div>
      <div className="fc-progress" style={{ marginBottom: '1rem' }}><span style={{ width: `${(left / total) * 100}%`, transition: 'width .05s linear' }} /></div>
      <div className="study-card" style={{ position: 'relative', minHeight: 360 }}>
        <motion.div key={q.key} className="qv" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.18 }}>
          {q.cue && <div className="qv-cue">{q.cue}</div>}
          <Rich as="div" className="qv-prompt" text={q.prompt} />
          <div className={`choices ${q.choices!.every((c) => c.length < 28) ? 'choices-grid' : ''}`}>
            {q.choices!.map((c, i) => {
              const cls = flash ? (q.correct!.includes(i) ? 'correct' : flash.pick === i ? 'wrong' : 'dim') : '';
              return (
                <button key={i} className={`choice ${cls}`} onClick={() => answer(i)}>
                  <span className="choice-key">{i + 1}</span><Rich text={c} />
                </button>
              );
            })}
          </div>
        </motion.div>
        {!started && <Countdown onDone={() => setStarted(true)} />}
      </div>
    </div>
  );
}
