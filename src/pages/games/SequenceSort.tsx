import { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { ModeProps } from '../../modes/types';
import { toQuestion, type Question } from '../../engine/question';
import { QuestionView } from '../../components/QuestionView';
import { HudItem } from '../../components/GameKit';
import { celebrate } from '../../components/celebrate';

export default function SequenceSort({ ctx, items, rec, onFinish }: ModeProps) {
  const qs = useMemo(() => items.map((it) => toQuestion(it, ctx, { prefer: 'native' })).filter((q): q is Question => !!q && q.kind === 'order'), [items, ctx]);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [perfects, setPerfects] = useState(0);
  const t0 = useRef(performance.now());
  const q = qs[i];

  const submit = (parts: boolean[]) => {
    const right = parts.filter(Boolean).length;
    const perfect = right === parts.length;
    const secs = (performance.now() - t0.current) / 1000;
    const speed = perfect ? Math.max(0, Math.round(60 - secs)) * 2 : 0;
    const pts = Math.round((right / parts.length) * 100) + (perfect ? 50 : 0) + speed;
    setScore((s) => s + pts);
    if (perfect) { setPerfects((p) => p + 1); celebrate('small'); }
    rec.record(q, perfect, 10 + parts.length * 2);
  };

  const next = () => {
    if (i + 1 >= qs.length) {
      onFinish({
        score, win: perfects === qs.length,
        headline: perfects === qs.length ? 'Perfectly ordered!' : 'Sequences sorted',
        sub: `${perfects} of ${qs.length} sequence${qs.length === 1 ? '' : 's'} perfect`,
        stats: [{ label: 'Perfect', value: `${perfects}/${qs.length}` }],
      });
      return;
    }
    t0.current = performance.now();
    setI(i + 1);
  };

  if (!q) return <p className="muted center">No ordering items in the selected units.</p>;

  return (
    <div className="game seq-wrap">
      <div className="hud">
        <HudItem label="Score" big>{score.toLocaleString()}</HudItem>
        <HudItem label="Sequence">{i + 1}/{qs.length}</HudItem>
        <HudItem label="Perfect">{perfects}</HudItem>
        <div className="hud-spacer" />
        <span className="muted small">Drag to reorder, or use the ▲▼ buttons. Faster perfect answers score more.</span>
      </div>
      <motion.div key={q.key} className="study-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
        <QuestionView q={q} onSubmit={(g) => submit(g.parts ?? [g.correct])} onContinue={next} />
      </motion.div>
    </div>
  );
}
