import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ModeProps } from '../../modes/types';
import { asCard, toQuestion } from '../../engine/question';
import { Rich } from '../../components/Rich';
import { useProgress } from '../../store/progress';
import { statKey } from '../../engine/session';
import { sfx } from '../../engine/sound';

export default function Flashcards({ set, ctx, items, options, rec, onFinish }: ModeProps) {
  const front = (options.front as 'term' | 'definition') ?? 'term';
  const [deck, setDeck] = useState(items);
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [dir, setDir] = useState(1);
  const [known, setKnown] = useState<Set<string>>(new Set());
  const [learning, setLearning] = useState<Set<string>>(new Set());
  const [round, setRound] = useState(1);
  const starred = useProgress((s) => s.starred);
  const toggleStar = useProgress((s) => s.toggleStar);

  const it = deck[i];
  const card = useMemo(() => (it ? asCard(it, front) : null), [it, front]);
  const done = i >= deck.length;

  const go = (d: number) => {
    const n = Math.max(0, Math.min(deck.length, i + d));
    if (n === i) return;
    setDir(d); setFlipped(false); setI(n); sfx.flip();
  };

  const sort = (good: boolean) => {
    if (!it) return;
    const q = toQuestion(it, ctx, { prefer: 'native' });
    if (q) rec.record(q, good, 5);
    setKnown((s) => { const n = new Set(s); if (good) n.add(it.id); else n.delete(it.id); return n; });
    setLearning((s) => { const n = new Set(s); if (!good) n.add(it.id); else n.delete(it.id); return n; });
    go(1);
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (done) { if (e.key === 'Enter') restartLearning(); return; }
      if (e.key === ' ') { e.preventDefault(); setFlipped((f) => !f); sfx.flip(); }
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowUp') { e.preventDefault(); sort(true); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); sort(false); }
      else if (e.key === 's' && it) toggleStar(set.id, it.id);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const restartLearning = () => {
    const rest = deck.filter((d) => learning.has(d.id) || !known.has(d.id));
    if (!rest.length) return finish();
    setDeck(rest); setI(0); setFlipped(false); setRound((r) => r + 1); setLearning(new Set());
  };

  const finish = () => onFinish({
    score: known.size, noHighScore: true,
    headline: known.size === items.length ? 'Whole deck known!' : 'Nice session',
    sub: `${known.size} of ${items.length} cards marked "know it" across ${round} round${round > 1 ? 's' : ''}.`,
    win: known.size === items.length,
  });

  const shuffleDeck = () => {
    const rest = deck.slice(i);
    for (let a = rest.length - 1; a > 0; a--) { const b = Math.floor(Math.random() * (a + 1)); [rest[a], rest[b]] = [rest[b], rest[a]]; }
    setDeck([...deck.slice(0, i), ...rest]); setFlipped(false); sfx.flip();
  };

  if (done) {
    const remaining = deck.filter((d) => !known.has(d.id)).length;
    return (
      <div className="fc-done">
        <div className="big-emoji">{remaining === 0 ? '🎉' : '📚'}</div>
        <h2>Round {round} complete</h2>
        <div className="fc-tally">
          <div className="tally good"><b>{deck.filter((d) => known.has(d.id)).length}</b><span>Know it</span></div>
          <div className="tally bad"><b>{remaining}</b><span>Still learning</span></div>
        </div>
        <div className="row-btns center">
          {remaining > 0 && <button className="btn btn-primary btn-lg" onClick={restartLearning}>Study {remaining} again <kbd>↵</kbd></button>}
          <button className={`btn btn-lg ${remaining === 0 ? 'btn-primary' : ''}`} onClick={finish}>Finish</button>
          <button className="btn btn-ghost btn-lg" onClick={() => { setI(0); setFlipped(false); }}>Restart deck</button>
        </div>
      </div>
    );
  }

  const k = statKey(set.id, it.id);
  const pairLabels = it.type === 'term' ? ['Term', 'Definition'] : ['Question', 'Answer'];
  const labels = front === 'term' ? pairLabels : [pairLabels[1], pairLabels[0]];
  return (
    <div className="fc">
      <div className="fc-top">
        <span className="muted">Round {round} · {i + 1} / {deck.length}</span>
        <div className="fc-progress"><span style={{ width: `${(i / deck.length) * 100}%` }} /></div>
        <span className="fc-counts"><span className="good">✓ {known.size}</span> <span className="bad">↻ {learning.size}</span></span>
      </div>
      <div className="fc-stage">
        <AnimatePresence mode="popLayout" custom={dir}>
          <motion.div key={it.id + round} className="fc-card-wrap" custom={dir}
            initial={{ x: dir * 120, opacity: 0, rotate: dir * 4 }} animate={{ x: 0, opacity: 1, rotate: 0 }}
            exit={{ x: -dir * 120, opacity: 0, rotate: -dir * 4 }} transition={{ type: 'spring', stiffness: 300, damping: 28 }}>
            <div className={`fc-card ${flipped ? 'flipped' : ''}`} onClick={() => { setFlipped(!flipped); sfx.flip(); }}>
              <div className="fc-face fc-front">
                <span className="fc-side">{labels[0]}</span>
                <Rich as="div" className="fc-text" text={card!.front} />
                <span className="fc-tap">Click or press Space to flip</span>
              </div>
              <div className="fc-face fc-back">
                <span className="fc-side">{labels[1]}</span>
                <Rich as="div" className="fc-text" text={card!.back} />
                {it.explanation && <Rich as="div" className="fc-expl" text={it.explanation} />}
              </div>
            </div>
            <button className={`star fc-star ${starred[k] ? 'on' : ''}`} onClick={() => toggleStar(set.id, it.id)} title="Star (S)">★</button>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="fc-controls">
        <button className="btn btn-lg fc-learning" onClick={() => sort(false)}>↻ Still learning <kbd>↓</kbd></button>
        <button className="icon-btn big" onClick={() => go(-1)} disabled={i === 0} title="Previous">←</button>
        <button className="icon-btn big" onClick={shuffleDeck} title="Shuffle remaining">🔀</button>
        <button className="icon-btn big" onClick={() => go(1)} title="Skip">→</button>
        <button className="btn btn-lg fc-know" onClick={() => sort(true)}>✓ Know it <kbd>↑</kbd></button>
      </div>
      {it.hint && !flipped && <p className="muted center small">Hint: <Rich text={it.hint} /></p>}
    </div>
  );
}
