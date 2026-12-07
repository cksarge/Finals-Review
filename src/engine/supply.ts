import type { Item } from './schema';
import { toQuestion, type AdaptCtx, type AdaptOpts, type Question } from './question';
import { shuffle } from './random';

/**
 * Endless question supply for games: cycles through the pool, reshuffling
 * each lap, and brings missed items back sooner.
 */
export function makeSupply(items: Item[], ctx: AdaptCtx, opts: AdaptOpts, fallback: AdaptOpts | null = { prefer: 'native' }) {
  let queue = shuffle(items);
  let lastId: string | null = null;
  const next = (o: AdaptOpts = opts): Question => {
    for (let tries = 0; tries < items.length * 2 + 2; tries++) {
      if (!queue.length) {
        queue = shuffle(items);
        if (queue.length > 1 && queue[0].id === lastId) queue.push(queue.shift()!);
      }
      const it = queue.shift()!;
      const q = toQuestion(it, ctx, o) ?? (fallback ? toQuestion(it, ctx, fallback) : null);
      if (q) { lastId = it.id; return q; }
    }
    throw new Error('No usable questions in this pool');
  };
  /** Put an item back a few questions from now. */
  const requeue = (itemId: string, gap = 3) => {
    const it = items.find((i) => i.id === itemId);
    if (!it) return;
    queue = queue.filter((i) => i.id !== itemId);
    queue.splice(Math.min(gap, queue.length), 0, it);
  };
  return { next, requeue };
}

/** A Question describing a term↔definition pair (for match-style games). */
export function pairQuestion(it: Item, ctx: AdaptCtx, left: string, right: string): Question {
  const base = toQuestion(it, ctx, { prefer: 'native' });
  return {
    ...(base ?? ({} as Question)),
    key: `${it.id}#pair`, itemId: it.id, setId: ctx.set.id, unit: it.unit,
    kind: 'typed', prompt: left, answerText: right, accept: [right], difficulty: it.difficulty ?? 2,
  };
}
