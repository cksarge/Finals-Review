import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { sfx } from '../engine/sound';
import { Rich } from './Rich';

export function HudItem({ label, children, big, className }: { label?: string; children: ReactNode; big?: boolean; className?: string }) {
  return <div className={`hud-item ${big ? 'hud-big' : ''} ${className ?? ''}`}>{label && <small>{label}</small>}{children}</div>;
}

export function Hearts({ n, max }: { n: number; max: number }) {
  return <span className="hearts">{Array.from({ length: max }, (_, i) => (i < n ? '❤️' : '🖤')).join('')}</span>;
}

/** 3-2-1-GO overlay. */
export function Countdown({ onDone, from = 3 }: { onDone: () => void; from?: number }) {
  const [n, setN] = useState(from);
  useEffect(() => {
    if (n === 0) { const t = setTimeout(onDone, 450); return () => clearTimeout(t); }
    sfx.tick();
    const t = setTimeout(() => setN(n - 1), 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);
  return (
    <div className="game-overlay">
      <AnimatePresence mode="popLayout">
        <motion.div key={n} className="countdown" initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }}>
          {n === 0 ? 'GO!' : n}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export interface Floater { id: number; x: number; y: number; text: string; color: string }
let fid = 0;
export function useFloaters() {
  const [items, setItems] = useState<Floater[]>([]);
  const add = (x: number, y: number, text: string, color = '#facc15') => {
    const id = ++fid;
    setItems((a) => [...a, { id, x, y, text, color }]);
    setTimeout(() => setItems((a) => a.filter((f) => f.id !== id)), 900);
  };
  const node = (
    <AnimatePresence>
      {items.map((f) => (
        <motion.div key={f.id} className="float-text" style={{ left: f.x, top: f.y, color: f.color }}
          initial={{ opacity: 0, y: 0, scale: 0.6 }} animate={{ opacity: 1, y: -50, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.7 }}>
          {f.text}
        </motion.div>
      ))}
    </AnimatePresence>
  );
  return { add, node };
}

export const CHOICE_COLORS = ['#ef4444', '#3b82f6', '#eab308', '#22c55e', '#a855f7', '#ec4899'];
export const CHOICE_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Legend mapping colored letters to answer choices (for snake / orbit). */
export function ChoiceLegend({ choices, highlight, reveal }: { choices: string[]; highlight?: number | null; reveal?: number | null }) {
  return (
    <div className="game-legend">
      {choices.map((c, i) => (
        <div key={i} className="legend-choice" style={{
          borderColor: reveal === i ? 'var(--good)' : highlight === i ? CHOICE_COLORS[i] : undefined,
          background: reveal === i ? 'color-mix(in srgb, var(--good) 15%, var(--card2))' : undefined,
        }}>
          <span className="lc-badge" style={{ background: CHOICE_COLORS[i] }}>{CHOICE_LABELS[i]}</span>
          <Rich text={c} />
        </div>
      ))}
    </div>
  );
}
