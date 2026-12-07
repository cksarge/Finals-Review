import type { Item, QuestionSet } from './schema';
import type { ItemStat } from './srs';
import { weakness } from './srs';
import { shuffle } from './random';

export interface PoolOpts {
  units?: string[];          // empty/undefined = all
  itemIds?: string[];        // drill specific items
  filter?: (it: Item) => boolean;
  weakFirst?: boolean;
  starredOnly?: boolean;
  limit?: number;
}

/** Choose the items for a session. */
export function buildPool(
  set: QuestionSet,
  stats: Record<string, ItemStat>,
  starred: Record<string, boolean>,
  opts: PoolOpts = {},
): Item[] {
  let items = set.items;
  if (opts.itemIds?.length) {
    const ids = new Set(opts.itemIds);
    items = items.filter((i) => ids.has(i.id));
  } else if (opts.units?.length) {
    const u = new Set(opts.units);
    items = items.filter((i) => u.has(i.unit));
  }
  if (opts.filter) items = items.filter(opts.filter);
  if (opts.starredOnly) items = items.filter((i) => starred[statKey(set.id, i.id)]);
  let out: Item[];
  if (opts.weakFirst) {
    // weakest first, with a little randomness so repeats aren't identical
    out = shuffle(items)
      .map((it) => ({ it, w: weakness(stats[statKey(set.id, it.id)]) + Math.random() * 0.08 }))
      .sort((a, b) => a.w - b.w)
      .map((x) => x.it);
  } else out = shuffle(items);
  return opts.limit ? out.slice(0, opts.limit) : out;
}

export const statKey = (setId: string, itemId: string) => `${setId}:${itemId}`;
