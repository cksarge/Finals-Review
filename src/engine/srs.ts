/**
 * Leitner-style mastery tracking. Box 0 = new/forgotten … box 5 = mastered.
 * Every answer in every mode (study or game) flows through `nextStat`.
 */
export interface ItemStat {
  box: number;
  seen: number;
  correct: number;
  wrong: number;
  streak: number;
  last: number;
  due: number;
}

export const MAX_BOX = 5;
const HOUR = 3600_000;
/** Review interval after reaching each box. */
const INTERVALS = [0, 0.1 * HOUR, 4 * HOUR, 24 * HOUR, 3 * 24 * HOUR, 7 * 24 * HOUR];

export function emptyStat(): ItemStat {
  return { box: 0, seen: 0, correct: 0, wrong: 0, streak: 0, last: 0, due: 0 };
}

export function nextStat(prev: ItemStat | undefined, correct: boolean, now = Date.now()): ItemStat {
  const s = { ...(prev ?? emptyStat()) };
  s.seen++;
  s.last = now;
  if (correct) {
    s.correct++;
    s.streak++;
    s.box = Math.min(MAX_BOX, s.box + 1);
  } else {
    s.wrong++;
    s.streak = 0;
    s.box = s.box >= 3 ? 1 : 0;
  }
  s.due = now + INTERVALS[s.box];
  return s;
}

/** 0..1 mastery fraction. */
export function mastery(s: ItemStat | undefined): number {
  return s ? s.box / MAX_BOX : 0;
}

export type Level = 'new' | 'learning' | 'familiar' | 'mastered';
export function level(s: ItemStat | undefined): Level {
  if (!s || s.seen === 0) return 'new';
  if (s.box >= MAX_BOX) return 'mastered';
  if (s.box >= 3) return 'familiar';
  return 'learning';
}

/** Lower = needs more work. Unseen items sit in the middle so weak items come first. */
export function weakness(s: ItemStat | undefined, now = Date.now()): number {
  if (!s || s.seen === 0) return 0.5;
  const acc = s.correct / s.seen;
  const overdue = s.due < now ? 0 : 0.1;
  return s.box / MAX_BOX * 0.7 + acc * 0.3 + overdue;
}
