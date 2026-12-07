import { useCallback, useRef, useState } from 'react';
import type { Question } from './question';
import { useProgress, levelInfo } from '../store/progress';
import { toast } from '../store/toasts';
import { sfx } from './sound';
import { statKey } from './session';
import type { ItemStat } from './srs';
import { celebrate } from '../components/celebrate';

export interface AnswerLog { q: Question; correct: boolean }

export interface Recorder {
  /** Record an answer: updates mastery, XP, daily streak. Returns XP gained. */
  record: (q: Question, correct: boolean, xp?: number) => number;
  /** Undo a wrong answer that the user overrode as correct. */
  override: (q: Question) => void;
  log: AnswerLog[];
  xp: number;
  correct: number;
  total: number;
  reset: () => void;
}

export function useRecorder(setId: string): Recorder {
  const log = useRef<AnswerLog[]>([]);
  const xpRef = useRef(0);
  const [, force] = useState(0);

  const gainXp = (n: number) => {
    const p = useProgress.getState();
    const before = levelInfo(p.xp).level;
    p.addXp(n);
    xpRef.current += n;
    const after = levelInfo(useProgress.getState().xp).level;
    if (after > before) {
      sfx.levelUp();
      celebrate('small', { x: 0.85, y: 0.1 });
      toast({ icon: '⬆️', title: `Level ${after}!`, body: 'Keep it up.', tone: 'gold' });
    }
  };

  const prev = useRef(new Map<string, ItemStat | undefined>());

  const record = useCallback((q: Question, correct: boolean, xp = 10) => {
    prev.current.set(q.key, useProgress.getState().stats[statKey(setId, q.itemId)]);
    useProgress.getState().record(setId, q.itemId, correct);
    log.current.push({ q, correct });
    const gained = correct ? xp : 1;
    gainXp(gained);
    force((x) => x + 1);
    return gained;
  }, [setId]);

  const override = useCallback((q: Question) => {
    const entry = [...log.current].reverse().find((l) => l.q.key === q.key);
    if (entry && !entry.correct) {
      entry.correct = true;
      // restore the stat from before the wrong answer, then record it as correct
      const k = statKey(setId, q.itemId);
      const before = prev.current.get(q.key);
      useProgress.setState((s) => {
        const stats = { ...s.stats };
        if (before) stats[k] = before; else delete stats[k];
        return { stats, totalAnswered: s.totalAnswered - 1 };
      });
      useProgress.getState().record(setId, q.itemId, true);
      gainXp(9);
      force((x) => x + 1);
    }
  }, [setId]);

  const reset = useCallback(() => { log.current = []; xpRef.current = 0; force((x) => x + 1); }, []);

  return {
    record, override, reset,
    log: log.current,
    xp: xpRef.current,
    correct: log.current.filter((l) => l.correct).length,
    total: log.current.length,
  };
}
