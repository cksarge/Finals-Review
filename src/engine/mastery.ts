import type { Item, QuestionSet } from './schema';
import { level, mastery, type ItemStat } from './srs';
import { statKey } from './session';

export interface MasterySummary {
  counts: { new: number; learning: number; familiar: number; mastered: number };
  pct: number;
  total: number;
}

export function summarize(setId: string, items: Item[], stats: Record<string, ItemStat>): MasterySummary {
  const counts = { new: 0, learning: 0, familiar: 0, mastered: 0 };
  let sum = 0;
  for (const it of items) {
    const s = stats[statKey(setId, it.id)];
    counts[level(s)]++;
    sum += mastery(s);
  }
  return { counts, pct: items.length ? sum / items.length : 0, total: items.length };
}

export function summarizeSet(set: QuestionSet, stats: Record<string, ItemStat>) {
  return summarize(set.id, set.items, stats);
}

export function daysUntil(date?: string): number | null {
  if (!date) return null;
  const d = new Date(date + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date(); now.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - now.getTime()) / 86400000);
}
