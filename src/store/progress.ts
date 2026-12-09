import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { renameId, renameKeys } from './renames';
import { nextStat, type ItemStat } from '../engine/srs';
import { statKey } from '../engine/session';

export interface HistoryEntry {
  at: number;
  mode: string;
  setId: string;
  score: number;
  correct: number;
  total: number;
}

export interface ProgressState {
  stats: Record<string, ItemStat>;
  starred: Record<string, boolean>;
  xp: number;
  totalAnswered: number;
  totalCorrect: number;
  streak: { count: number; last: string };
  daily: Record<string, number>;
  highScores: Record<string, number>;
  modePlays: Record<string, number>;
  badges: Record<string, number>;
  history: HistoryEntry[];
  unitSelection: Record<string, string[]>;
  lastSetId?: string;

  record: (setId: string, itemId: string, correct: boolean) => void;
  addXp: (n: number) => void;
  toggleStar: (setId: string, itemId: string) => void;
  finishSession: (e: HistoryEntry, scoreKey?: string, higherIsBetter?: boolean) => { isBest: boolean; prevBest?: number };
  setUnits: (setId: string, units: string[]) => void;
  setLastSet: (setId: string) => void;
  awardBadge: (id: string) => boolean;
  resetSet: (setId: string) => void;
  resetAll: () => void;
  importState: (s: Partial<ProgressState>) => void;
}

export function today(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function yesterday(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return today(d);
}

const initial = {
  stats: {}, starred: {}, xp: 0, totalAnswered: 0, totalCorrect: 0,
  streak: { count: 0, last: '' }, daily: {}, highScores: {}, modePlays: {}, badges: {},
  history: [], unitSelection: {},
};

export const useProgress = create<ProgressState>()(
  persist(
    (set, get) => ({
      ...initial,
      record: (setId, itemId, correct) => {
        const k = statKey(setId, itemId);
        const t = today();
        set((s) => {
          let streak = s.streak;
          if (streak.last !== t) streak = { count: streak.last === yesterday() ? streak.count + 1 : 1, last: t };
          return {
            stats: { ...s.stats, [k]: nextStat(s.stats[k], correct) },
            totalAnswered: s.totalAnswered + 1,
            totalCorrect: s.totalCorrect + (correct ? 1 : 0),
            daily: { ...s.daily, [t]: (s.daily[t] ?? 0) + 1 },
            streak,
          };
        });
      },
      addXp: (n) => set((s) => ({ xp: Math.max(0, s.xp + Math.round(n)) })),
      toggleStar: (setId, itemId) => {
        const k = statKey(setId, itemId);
        set((s) => {
          const starred = { ...s.starred };
          if (starred[k]) delete starred[k];
          else starred[k] = true;
          return { starred };
        });
      },
      finishSession: (e, scoreKey, higherIsBetter = true) => {
        const prevBest = scoreKey ? get().highScores[scoreKey] : undefined;
        const isBest = !!scoreKey && (prevBest === undefined || (higherIsBetter ? e.score > prevBest : e.score < prevBest));
        set((s) => ({
          history: [e, ...s.history].slice(0, 300),
          modePlays: { ...s.modePlays, [e.mode]: (s.modePlays[e.mode] ?? 0) + 1 },
          highScores: isBest && scoreKey ? { ...s.highScores, [scoreKey]: e.score } : s.highScores,
        }));
        return { isBest, prevBest };
      },
      setUnits: (setId, units) => set((s) => ({ unitSelection: { ...s.unitSelection, [setId]: units } })),
      setLastSet: (setId) => set({ lastSetId: setId }),
      awardBadge: (id) => {
        if (get().badges[id]) return false;
        set((s) => ({ badges: { ...s.badges, [id]: Date.now() } }));
        return true;
      },
      resetSet: (setId) => set((s) => {
        const pre = setId + ':';
        const strip = <T,>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith(pre)));
        return { stats: strip(s.stats), starred: strip(s.starred) };
      }),
      resetAll: () => set({ ...initial }),
      importState: (data) => set({ ...initial, ...migrateProgress(data) }),
    }),
    { name: 'frg-progress', version: 2, migrate: (s) => migrateProgress(s as Partial<ProgressState>) as ProgressState },
  ),
);

function migrateProgress(s: Partial<ProgressState>): Partial<ProgressState> {
  return {
    ...s,
    stats: renameKeys(s.stats), starred: renameKeys(s.starred), highScores: renameKeys(s.highScores),
    unitSelection: renameKeys(s.unitSelection),
    history: s.history?.map((h) => ({ ...h, setId: renameId(h.setId) })),
    lastSetId: s.lastSetId && renameId(s.lastSetId),
  };
}

/** XP → level curve. Level n needs 100·n·(n-1)/2 … grows gently. */
export function levelInfo(xp: number) {
  let lvl = 1, need = 150, acc = 0;
  while (xp >= acc + need) { acc += need; lvl++; need = Math.round(need * 1.18); }
  return { level: lvl, into: xp - acc, need, pct: (xp - acc) / need };
}
