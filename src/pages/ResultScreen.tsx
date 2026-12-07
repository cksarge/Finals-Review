import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useEffect } from 'react';
import type { QuestionSet } from '../engine/schema';
import type { ModeDef, ModeResult } from '../modes/types';
import type { Recorder } from '../engine/useRecorder';
import { Rich } from '../components/Rich';
import { ProgressRing } from '../components/ProgressRing';

interface Props {
  set: QuestionSet;
  mode: ModeDef;
  result: ModeResult & { isBest: boolean; prevBest?: number };
  rec: Recorder;
  onAgain: () => void;
  onDrill: (ids: string[]) => void;
  onSetup: () => void;
}

export function ResultScreen({ set, mode, result, rec, onAgain, onDrill, onSetup }: Props) {
  const acc = rec.total ? rec.correct / rec.total : 0;
  // unique missed items (last attempt wins only if never answered right)
  const missedMap = new Map<string, (typeof rec.log)[number]>();
  const gotRight = new Set<string>();
  for (const l of rec.log) {
    if (l.correct) gotRight.add(l.q.itemId);
    else missedMap.set(l.q.itemId, l);
  }
  const missed = [...missedMap.values()];

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Enter') onAgain(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onAgain]);

  return (
    <div className="page result" style={{ ['--accent' as string]: set.color ?? '#7c5cff' }}>
      <motion.div className="result-card" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', damping: 18 }}>
        <div className="result-top" style={{ background: `linear-gradient(135deg, ${mode.hue[0]}, ${mode.hue[1]})` }}>
          <div className="result-icon">{result.win === false ? '💥' : mode.icon}</div>
          <h1>{result.headline}</h1>
          {result.sub && <p>{result.sub}</p>}
          {!result.noHighScore && (
            <motion.div className="result-score" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.2, type: 'spring' }}>
              {result.scoreLabel ?? result.score.toLocaleString()}
            </motion.div>
          )}
          {result.isBest && <div className="best-badge">🏅 New personal best!{result.prevBest !== undefined && <small> (was {result.prevBest.toLocaleString()})</small>}</div>}
        </div>
        <div className="result-stats">
          {rec.total > 0 && (
            <div className="rstat ring-stat">
              <ProgressRing value={acc} size={64} color={acc >= 0.8 ? 'var(--good)' : acc >= 0.6 ? 'var(--warn)' : 'var(--bad)'} />
              <span>Accuracy</span>
            </div>
          )}
          <div className="rstat"><b>{rec.correct}/{rec.total}</b><span>Correct</span></div>
          <div className="rstat"><b>+{rec.xp}</b><span>XP earned</span></div>
          {result.stats?.map((s) => <div className="rstat" key={s.label}><b>{s.value}</b><span>{s.label}</span></div>)}
        </div>

        <div className="result-actions">
          <button className="btn btn-primary btn-lg" onClick={onAgain}>Play again <kbd>↵</kbd></button>
          {missed.length > 0 && <button className="btn btn-lg" onClick={() => onDrill(missed.map((m) => m.q.itemId))}>Drill {missed.length} missed</button>}
          <button className="btn btn-ghost btn-lg" onClick={onSetup}>Settings</button>
          <Link className="btn btn-ghost btn-lg" to={`/set/${set.id}`}>Back to set</Link>
        </div>

        {missed.length > 0 && (
          <div className="missed">
            <h3>Review what you missed</h3>
            {missed.map(({ q }) => (
              <div className="missed-item" key={q.itemId}>
                <Rich as="div" className="missed-q" text={q.kind === 'cloze' ? q.prompt.replace(/\{\{(.+?)(\|.*?)?\}\}/g, '_____') : q.prompt} />
                <div className="missed-a">✓ <Rich text={q.answerText} /></div>
                {q.explanation && <Rich as="div" className="missed-e" text={q.explanation} />}
                {gotRight.has(q.itemId) && <span className="tag tag-good">got it later</span>}
              </div>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
}
