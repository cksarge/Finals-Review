import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useAnimation } from 'framer-motion';
import type { ModeProps } from '../../modes/types';
import { makeSupply } from '../../engine/supply';
import type { Question } from '../../engine/question';
import { QuestionView } from '../../components/QuestionView';
import { HudItem } from '../../components/GameKit';
import { Rich } from '../../components/Rich';
import { sfx } from '../../engine/sound';

const COLORS = ['#f472b6', '#fb923c', '#facc15', '#4ade80', '#22d3ee', '#818cf8', '#c084fc'];
const MAX_WOBBLE = 3;
const TIME = 25;

interface Block { id: number; w: number; off: number; color: string }

export default function TowerClimb({ ctx, items, rec, onFinish }: ModeProps) {
  // alternate recognition and recall as the tower grows
  const supply = useMemo(() => makeSupply(items, ctx, { prefer: 'native', direction: 'mixed' }), [items, ctx]);
  const [q, setQ] = useState<Question>(() => supply.next({ prefer: 'choice', direction: 'mixed' }));
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [wobbles, setWobbles] = useState(0);
  const [phase, setPhase] = useState<'ask' | 'answered' | 'collapsed'>('ask');
  const [timeLeft, setTimeLeft] = useState(TIME);
  const [timedOut, setTimedOut] = useState(false);
  const tower = useAnimation();
  const nid = useRef(0);
  const t0 = useRef(performance.now());
  const bestStreak = useRef(0);
  const streak = useRef(0);

  useEffect(() => {
    if (phase !== 'ask') return;
    t0.current = performance.now();
    const t = setInterval(() => {
      const l = TIME - (performance.now() - t0.current) / 1000;
      setTimeLeft(l);
      if (l <= 0) { clearInterval(t); setTimedOut(true); wrong(); }
    }, 100);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, q.key]);

  const height = blocks.length;

  const right = () => {
    rec.record(q, true, 10 + Math.floor(height / 5) * 2);
    streak.current++;
    bestStreak.current = Math.max(bestStreak.current, streak.current);
    const fast = (performance.now() - t0.current) / 1000 < 6;
    // fast answers place blocks neatly; slow ones are a bit off-centre
    const off = fast ? 0 : (Math.random() - 0.5) * 24;
    setBlocks((b) => [...b, { id: ++nid.current, w: 150 - Math.min(60, b.length * 2), off, color: COLORS[b.length % COLORS.length] }]);
    sfx.pop();
    setPhase('answered');
  };

  const wrong = () => {
    rec.record(q, false);
    supply.requeue(q.itemId);
    streak.current = 0;
    const w = wobbles + 1;
    setWobbles(w);
    sfx.hurt();
    if (w >= MAX_WOBBLE) {
      void tower.start({ rotate: [0, 8, -12, 70], y: [0, 0, 0, 300], opacity: [1, 1, 1, 0], transition: { duration: 1.4, ease: 'easeIn' } });
      sfx.boom();
      setPhase('collapsed');
    } else {
      void tower.start({ rotate: [0, -6, 5, -3, 2, 0], transition: { duration: 0.9 } });
      setPhase('answered');
    }
  };

  const next = () => {
    if (phase === 'collapsed' || wobbles >= MAX_WOBBLE) {
      onFinish({
        score: height, scoreLabel: `${height} floor${height === 1 ? '' : 's'}`,
        headline: height >= 20 ? 'Skyscraper!' : height >= 10 ? 'Impressive tower!' : 'Timber!',
        sub: `Your tower reached ${height} floors before collapsing.`,
        win: height >= 10,
        stats: [{ label: 'Best streak', value: String(bestStreak.current) }],
      });
      return;
    }
    // recall (typed) questions mixed in every 3rd floor once you're going
    const typed = height >= 3 && height % 3 === 0;
    setTimedOut(false);
    setQ(supply.next(typed ? { prefer: 'typed', direction: 'definition' } : { prefer: height < 3 ? 'choice' : 'native', direction: 'mixed' }));
    setPhase('ask');
  };

  // keep the top of the tower in view
  const visible = 16;
  const shift = Math.max(0, height - visible) * 30;

  return (
    <div className="game">
      <div className="hud">
        <HudItem label="Height" big>{height}</HudItem>
        <HudItem label="Wobbles">{'🟠'.repeat(wobbles)}{'⚪'.repeat(MAX_WOBBLE - wobbles)}</HudItem>
        <div className="hud-spacer" />
        <span className="muted small">Fast answers (&lt; 6s) stack cleanly. Every 3rd floor is a typed question.</span>
      </div>
      <div className="tower-layout">
        <div className="tower-shaft">
          <div className="tower-height">{height} 🏗️</div>
          <div className="wobbles">{wobbles > 0 && '⚠️'.repeat(wobbles)}</div>
          <motion.div className="tower-stack" animate={tower} style={{ bottom: 18 - shift, x: '-50%' }}>
            {blocks.map((b, i) => (
              <motion.div key={b.id} className="block" style={{ width: b.w, background: b.color, marginLeft: b.off }}
                initial={{ y: -300, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }}>
                {i + 1}
              </motion.div>
            ))}
          </motion.div>
          <div className="tower-ground" />
        </div>
        <div className="study-card">
          {timedOut ? (
            <div className="qv">
              <Rich as="div" className="qv-prompt" text={q.kind === 'cloze' ? q.answerText : q.prompt} />
              <div className="feedback bad">
                <strong style={{ color: 'var(--bad)' }}>⏰ Out of time. The tower wobbles!</strong>
                <div className="feedback-answer">Answer: <Rich text={q.answerText} /></div>
                <button className="btn btn-primary feedback-continue" autoFocus onClick={next}>Continue</button>
              </div>
            </div>
          ) : (
            <QuestionView key={q.key} q={q} timer={phase === 'ask' ? timeLeft / TIME : undefined}
              onSubmit={(g) => (g.correct ? right() : wrong())} onContinue={next} />
          )}
          {phase === 'collapsed' && <p className="center" style={{ font: '800 1.4rem var(--display)', color: 'var(--bad)' }}>💥 The tower collapsed!</p>}
        </div>
      </div>
    </div>
  );
}
