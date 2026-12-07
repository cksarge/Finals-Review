import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ModeProps } from '../../modes/types';
import type { Item } from '../../engine/schema';
import { toQuestion, type Question } from '../../engine/question';
import { QuestionView } from '../../components/QuestionView';
import { shuffle, sample } from '../../engine/random';
import { useSettings } from '../../store/settings';
import { sfx } from '../../engine/sound';
import { celebrate } from '../../components/celebrate';

interface Cell { item: Item; value: number; dd: boolean; used: boolean }
interface Col { title: string; cells: Cell[] }

const ROWS = 5;

export default function CategoryBoard({ set, ctx, items, options, rec, onFinish }: ModeProps) {
  const nPlayers = Number(options.players ?? 1);
  const savedNames = useSettings((s) => s.playerNames);
  const [names, setNames] = useState(() => Array.from({ length: nPlayers }, (_, i) => savedNames[i] ?? `Player ${i + 1}`));
  const [scores, setScores] = useState(() => Array(nPlayers).fill(0) as number[]);
  const [turn, setTurn] = useState(0);

  const [cols, setCols] = useState<Col[]>(() => {
    const byUnit = new Map<string, Item[]>();
    for (const it of items) byUnit.set(it.unit, [...(byUnit.get(it.unit) ?? []), it]);
    let groups: { title: string; its: Item[] }[] = [...byUnit.entries()]
      .filter(([, its]) => its.length >= 2)
      .map(([u, its]) => ({ title: set.units.find((x) => x.id === u)?.title ?? u, its }));
    if (groups.length < 2) {
      const sh = shuffle(items);
      groups = [];
      for (let i = 0; i < sh.length && groups.length < 6; i += ROWS) groups.push({ title: `Mix ${groups.length + 1}`, its: sh.slice(i, i + ROWS) });
    }
    groups = sample(groups, 6);
    const c: Col[] = groups.map((g) => ({
      title: g.title.replace(/^Unit \d+:\s*/i, ''),
      cells: sample(g.its, ROWS)
        .sort((a, b) => (a.difficulty ?? 2) - (b.difficulty ?? 2))
        .map((item, r) => ({ item, value: (r + 1) * 100, dd: false, used: false })),
    }));
    const all = c.flatMap((col) => col.cells.filter((cell) => cell.value >= 300));
    for (const cell of sample(all, all.length >= 15 ? 2 : 1)) cell.dd = true;
    return c;
  });

  const [open, setOpen] = useState<{ c: number; r: number; q: Question; wager?: number; stage: 'dd' | 'q' } | null>(null);
  const [wagerInput, setWagerInput] = useState(500);
  const [answered, setAnswered] = useState<boolean | null>(null);

  const rows = Math.max(...cols.map((c) => c.cells.length));
  const remaining = cols.reduce((n, c) => n + c.cells.filter((x) => !x.used).length, 0);

  const pick = (c: number, r: number) => {
    const cell = cols[c].cells[r];
    if (!cell || cell.used) return;
    const q = toQuestion(cell.item, ctx, { prefer: 'native', direction: 'definition' }) ?? toQuestion(cell.item, ctx, { prefer: 'choice' })!;
    setAnswered(null);
    if (cell.dd) {
      sfx.levelUp();
      setWagerInput(Math.min(Math.max(scores[turn], 1000), Math.max(500, cell.value)));
      setOpen({ c, r, q, stage: 'dd' });
    } else {
      sfx.click();
      setOpen({ c, r, q, stage: 'q' });
    }
  };

  const maxWager = Math.max(scores[turn], 1000);

  const onSubmit = (correct: boolean) => {
    if (!open) return;
    const cell = cols[open.c].cells[open.r];
    const value = open.wager ?? cell.value;
    rec.record(open.q, correct, Math.round(value / 20));
    setAnswered(correct);
    setScores((s) => {
      const n = [...s];
      if (correct) n[turn] += value;
      else if (nPlayers > 1 || open.wager !== undefined) n[turn] -= value;
      return n;
    });
    if (correct && open.wager) celebrate('small');
  };

  const close = () => {
    if (!open) return;
    const nextCols = cols.map((col, ci) => ({ ...col, cells: col.cells.map((cell, ri) => (ci === open.c && ri === open.r ? { ...cell, used: true } : cell)) }));
    setCols(nextCols);
    setOpen(null);
    setTurn((t) => (t + 1) % nPlayers);
    const left = nextCols.reduce((n, c) => n + c.cells.filter((x) => !x.used).length, 0);
    if (left === 0) {
      useSettings.getState().set({ playerNames: [...names, ...savedNames.slice(names.length)] });
      const best = Math.max(...scores);
      const winner = names[scores.indexOf(best)];
      onFinish({
        score: nPlayers === 1 ? scores[0] : best,
        win: nPlayers === 1 ? scores[0] > 0 : true,
        headline: nPlayers === 1 ? 'Board cleared!' : `${winner} wins!`,
        sub: nPlayers === 1 ? 'Final score' : names.map((n, i) => `${n}: ${scores[i].toLocaleString()}`).join(' · '),
        noHighScore: nPlayers > 1,
      });
    }
  };

  return (
    <div className="game">
      <div className="scoreboard">
        {names.map((n, i) => (
          <div key={i} className={`player ${i === turn && nPlayers > 1 ? 'turn' : ''}`}>
            {nPlayers > 1 ? <input value={n} onChange={(e) => setNames(names.map((x, j) => (j === i ? e.target.value : x)))} /> : <span className="muted small">Score</span>}
            <b style={{ color: scores[i] < 0 ? 'var(--bad)' : undefined }}>{scores[i].toLocaleString()}</b>
          </div>
        ))}
        <div className="hud-spacer" />
        <div className="muted small" style={{ alignSelf: 'center' }}>{remaining} tiles left{nPlayers > 1 && ` · ${names[turn]}'s pick`}</div>
      </div>
      <div className="board" style={{ gridTemplateColumns: `repeat(${cols.length}, 1fr)` }}>
        {cols.map((c, i) => <div key={i} className="board-head">{c.title}</div>)}
        {Array.from({ length: rows }, (_, r) => cols.map((c, ci) => {
          const cell = c.cells[r];
          if (!cell) return <div key={`${ci}-${r}`} />;
          return (
            <motion.button key={`${ci}-${r}`} className="board-cell" disabled={cell.used} onClick={() => pick(ci, r)}
              whileHover={cell.used ? undefined : { scale: 1.04 }} whileTap={{ scale: 0.96 }}>
              {cell.value}
            </motion.button>
          );
        }))}
      </div>

      <AnimatePresence>
        {open && (
          <motion.div className="modal-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="modal" initial={{ scale: 0.85, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0 }}>
              <div className="modal-head">
                <span className="eyebrow" style={{ margin: 0 }}>{cols[open.c].title} · {open.wager ? `Wager ${open.wager}` : cols[open.c].cells[open.r].value}{nPlayers > 1 && ` · ${names[turn]}`}</span>
              </div>
              {open.stage === 'dd' ? (
                <div className="dd-banner">
                  <h2>⭐ Double Down! ⭐</h2>
                  <p className="muted">Wager up to {maxWager.toLocaleString()} points. Get it right to win it, wrong to lose it.</p>
                  <input type="range" min={5} max={maxWager} step={5} value={wagerInput} onChange={(e) => setWagerInput(Number(e.target.value))} style={{ width: '100%' }} />
                  <div style={{ font: '700 2rem var(--display)', margin: '.5rem 0 1rem' }}>{wagerInput.toLocaleString()}</div>
                  <button className="btn btn-primary btn-lg" autoFocus onClick={() => setOpen({ ...open, wager: wagerInput, stage: 'q' })}>Lock it in</button>
                </div>
              ) : (
                <QuestionView q={open.q} onSubmit={(g) => onSubmit(g.correct)} onContinue={close}
                  onOverride={() => { rec.override(open.q); const v = open.wager ?? cols[open.c].cells[open.r].value; setScores((s) => { const n = [...s]; n[turn] += (nPlayers > 1 || open.wager !== undefined) ? v * 2 : v; return n; }); setAnswered(true); }} />
              )}
              {answered !== null && <div className="center" style={{ marginTop: '.8rem', font: '800 1.4rem var(--display)', color: answered ? 'var(--good)' : 'var(--bad)' }}>
                {answered ? `+${(open.wager ?? cols[open.c].cells[open.r].value).toLocaleString()}` : (nPlayers > 1 || open.wager !== undefined) ? `−${(open.wager ?? cols[open.c].cells[open.r].value).toLocaleString()}` : 'No points'}
              </div>}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
