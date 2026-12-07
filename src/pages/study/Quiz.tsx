import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { ModeProps } from '../../modes/types';
import { toQuestion, type Prefer, type TermDirection } from '../../engine/question';
import { QuestionView } from '../../components/QuestionView';

export default function Quiz({ ctx, items, options, rec, onFinish }: ModeProps) {
  const prefer = (options.style as Prefer) ?? 'native';
  const dir = (options.direction as TermDirection) ?? 'mixed';
  const qs = useMemo(() => items
    .map((it) => toQuestion(it, ctx, { prefer, direction: dir }) ?? toQuestion(it, ctx, { prefer: 'native', direction: dir }))
    .filter((q) => q !== null), [items, ctx, prefer, dir]);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const q = qs[i];

  const next = () => {
    if (i + 1 >= qs.length) {
      const pct = qs.length ? Math.round((rec.correct / qs.length) * 100) : 0;
      onFinish({
        score: pct, scoreLabel: `${pct}%`, noHighScore: false, win: pct >= 90,
        headline: pct >= 90 ? 'Outstanding!' : pct >= 75 ? 'Solid work' : pct >= 50 ? 'Getting there' : 'Keep practicing',
        sub: `${rec.correct} of ${qs.length} correct`,
      });
    } else setI(i + 1);
  };

  if (!q) return <p className="muted center">No questions available.</p>;

  return (
    <div className="study-wrap">
      <div className="quiz-top">
        <span className="muted">Question {i + 1} of {qs.length}</span>
        <div className="fc-progress"><span style={{ width: `${(i / qs.length) * 100}%` }} /></div>
        <span className="quiz-score">{score} ✓ {streak >= 3 && <span className="streak-flame">🔥{streak}</span>}</span>
      </div>
      <motion.div key={q.key} className="study-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
        <QuestionView q={q}
          onSubmit={(g) => { rec.record(q, g.correct); if (g.correct) { setScore((s) => s + 1); setStreak((s) => s + 1); } else setStreak(0); }}
          onOverride={() => { rec.override(q); setScore((s) => s + 1); }}
          onContinue={next} />
      </motion.div>
    </div>
  );
}
