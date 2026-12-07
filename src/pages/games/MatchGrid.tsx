import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { ModeProps } from '../../modes/types';
import { asPair } from '../../engine/question';
import { pairQuestion } from '../../engine/supply';
import { shuffle } from '../../engine/random';
import { Rich } from '../../components/Rich';
import { HudItem, Countdown } from '../../components/GameKit';
import { sfx } from '../../engine/sound';

interface Tile { id: string; itemId: string; side: 'L' | 'R'; text: string }

export default function MatchGrid({ ctx, items, options, rec, onFinish }: ModeProps) {
  const memory = options.variant === 'memory';
  const pairs = useMemo(() => items.map((it) => ({ it, p: asPair(it)! })).filter((x) => x.p), [items]);
  const tiles = useMemo<Tile[]>(() => shuffle(pairs.flatMap(({ it, p }) => [
    { id: it.id + 'L', itemId: it.id, side: 'L' as const, text: p.left },
    { id: it.id + 'R', itemId: it.id, side: 'R' as const, text: p.right },
  ])), [pairs]);
  const [started, setStarted] = useState(false);
  const [sel, setSel] = useState<string[]>([]);
  const [bad, setBad] = useState<string[]>([]);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [justDone, setJustDone] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [penalty, setPenalty] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const t0 = useRef(0);
  const missedOnce = useRef(new Set<string>());
  const lock = useRef(false);

  useEffect(() => {
    if (!started) return;
    t0.current = performance.now();
    const t = setInterval(() => setNow((performance.now() - t0.current) / 1000), 100);
    return () => clearInterval(t);
  }, [started]);

  const time = now + penalty;

  useEffect(() => {
    if (started && done.size === pairs.length && pairs.length) {
      const final = Math.round(time * 10) / 10;
      setTimeout(() => onFinish({
        score: final, scoreLabel: `${final.toFixed(1)}s`, higherIsBetter: false, win: true,
        headline: mistakes === 0 ? 'Perfect match!' : 'All matched!',
        sub: `${pairs.length} pairs · ${mistakes} mistake${mistakes === 1 ? '' : 's'}${penalty ? ` (+${penalty}s penalty)` : ''}`,
        stats: [{ label: 'Pairs', value: String(pairs.length) }, { label: 'Mistakes', value: String(mistakes) }],
      }), 500);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const click = (t: Tile) => {
    if (lock.current || done.has(t.itemId) || sel.includes(t.id)) {
      if (sel.includes(t.id) && !memory) setSel([]);
      return;
    }
    sfx.click();
    if (sel.length === 0) { setSel([t.id]); return; }
    const first = tiles.find((x) => x.id === sel[0])!;
    if (!memory && first.side === t.side) { setSel([t.id]); return; }
    const pair = [first.id, t.id];
    setSel(pair);
    if (first.itemId === t.itemId && first.side !== t.side) {
      const it = items.find((i) => i.id === t.itemId)!;
      const p = asPair(it)!;
      if (!missedOnce.current.has(it.id)) rec.record(pairQuestion(it, ctx, p.left, p.right), true, memory ? 6 : 10);
      setJustDone(t.itemId);
      setTimeout(() => {
        setDone((d) => new Set(d).add(t.itemId));
        setSel([]);
        setJustDone(null);
      }, memory ? 450 : 250);
      sfx.correct();
    } else {
      lock.current = true;
      setBad(pair);
      setMistakes((m) => m + 1);
      if (!memory) {
        setPenalty((p) => p + 2);
        sfx.wrong();
        // the first-picked tile's item counts as missed (once)
        const it = items.find((i) => i.id === first.itemId)!;
        if (!missedOnce.current.has(it.id)) {
          missedOnce.current.add(it.id);
          const p = asPair(it)!;
          rec.record(pairQuestion(it, ctx, p.left, p.right), false);
        }
      }
      setTimeout(() => { setBad([]); setSel([]); lock.current = false; }, memory ? 900 : 450);
    }
  };

  return (
    <div className="game">
      <div className="hud">
        <HudItem label="Time" big>{time.toFixed(1)}s</HudItem>
        <HudItem label="Matched">{done.size}/{pairs.length}</HudItem>
        <HudItem label="Mistakes">{mistakes}</HudItem>
        <div className="hud-spacer" />
        {!memory && <span className="muted small">Wrong match = +2s</span>}
      </div>
      <div className="match-grid" style={{ position: 'relative' }}>
        {tiles.map((t) => {
          if (done.has(t.itemId)) return <div key={t.id} className="tile-m tile-gone" />;
          const isSel = sel.includes(t.id);
          const isBad = bad.includes(t.id);
          const isGood = justDone === t.itemId;
          const faceDown = memory && !isSel && !isGood;
          return (
            <motion.button key={t.id} className={`tile-m ${t.side === 'L' ? 'term' : ''} ${isSel ? 'sel' : ''} ${isBad ? 'bad shake' : ''} ${isGood ? 'good' : ''} ${faceDown ? 'hidden' : ''}`}
              onClick={() => click(t)}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={isGood ? { opacity: 0, scale: 0.6 } : { opacity: 1, scale: 1, rotateY: faceDown ? 180 : 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}>
              {faceDown ? <span style={{ transform: 'rotateY(180deg)' }}>?</span> : <Rich text={t.text} />}
            </motion.button>
          );
        })}
        {!started && <Countdown onDone={() => setStarted(true)} />}
      </div>
    </div>
  );
}
