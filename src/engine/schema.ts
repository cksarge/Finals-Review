import { z } from 'zod';

/**
 * Question-set format. Every study mode and game reads from this.
 * See SETS.md for the authoring guide.
 */

const base = {
  id: z.string().min(1),
  unit: z.string().min(1),
  hint: z.string().optional(),
  explanation: z.string().optional(),
  difficulty: z.number().int().min(1).max(3).optional(),
  tags: z.array(z.string()).optional(),
  image: z.string().optional(),
};

export const TermItem = z.object({
  ...base,
  type: z.literal('term'),
  term: z.string().min(1),
  definition: z.string().min(1),
  /** Extra accepted typed answers for the term (e.g. abbreviations). */
  accept: z.array(z.string()).optional(),
});

export const McqItem = z.object({
  ...base,
  type: z.literal('mcq'),
  prompt: z.string().min(1),
  choices: z.array(z.string().min(1)).min(2),
  answer: z.number().int().min(0),
});

export const MultiItem = z.object({
  ...base,
  type: z.literal('multi'),
  prompt: z.string().min(1),
  choices: z.array(z.string().min(1)).min(2),
  answers: z.array(z.number().int().min(0)).min(1),
});

export const TfItem = z.object({
  ...base,
  type: z.literal('tf'),
  prompt: z.string().min(1),
  answer: z.boolean(),
});

export const ShortItem = z.object({
  ...base,
  type: z.literal('short'),
  prompt: z.string().min(1),
  accept: z.array(z.string().min(1)).min(1),
  /** Allow small typos (default true). Set false for exact spelling, e.g. language accents. */
  lenient: z.boolean().optional(),
  /** Require accents to match (default false). */
  strictAccents: z.boolean().optional(),
});

export const NumericItem = z.object({
  ...base,
  type: z.literal('numeric'),
  prompt: z.string().min(1),
  answer: z.number(),
  /** Absolute tolerance. Defaults to 1% of the answer (or 0.01 if answer is 0). */
  tolerance: z.number().min(0).optional(),
  /** Measurement unit shown with the answer, e.g. "mol" or "m/s". */
  unitLabel: z.string().optional(),
});

export const OrderItem = z.object({
  ...base,
  type: z.literal('order'),
  prompt: z.string().min(1),
  sequence: z.array(z.string().min(1)).min(2),
});

export const ClozeItem = z.object({
  ...base,
  type: z.literal('cloze'),
  /** Use {{answer}} or {{answer|alt1|alt2}} for blanks. */
  text: z.string().regex(/\{\{.+?\}\}/, 'cloze text needs at least one {{blank}}'),
});

export const Item = z.discriminatedUnion('type', [
  TermItem, McqItem, MultiItem, TfItem, ShortItem, NumericItem, OrderItem, ClozeItem,
]);

export const Unit = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
});

export const QuestionSet = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, 'id must be lowercase letters, numbers, dashes'),
  title: z.string().min(1),
  subject: z.string().min(1),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  icon: z.string().optional(),
  description: z.string().optional(),
  examDate: z.string().optional(),
  /** Optional, to tell apart the same course taught by different teachers. */
  teacher: z.string().optional(),
  units: z.array(Unit).min(1),
  items: z.array(Item).min(1),
});

export type TermItem = z.infer<typeof TermItem>;
export type McqItem = z.infer<typeof McqItem>;
export type MultiItem = z.infer<typeof MultiItem>;
export type TfItem = z.infer<typeof TfItem>;
export type ShortItem = z.infer<typeof ShortItem>;
export type NumericItem = z.infer<typeof NumericItem>;
export type OrderItem = z.infer<typeof OrderItem>;
export type ClozeItem = z.infer<typeof ClozeItem>;
export type Item = TermItem | McqItem | MultiItem | TfItem | ShortItem | NumericItem | OrderItem | ClozeItem;
export type ItemType = Item['type'];
export type Unit = z.infer<typeof Unit>;
export type QuestionSet = Omit<z.infer<typeof QuestionSet>, 'items'> & { items: Item[] };

export interface Issue { level: 'error' | 'warning'; path: string; message: string }

/** Full validation: schema + semantic checks. Used by the CLI validator and the Import page. */
export function validateSet(raw: unknown): { set?: QuestionSet; issues: Issue[] } {
  const issues: Issue[] = [];
  const parsed = QuestionSet.safeParse(raw);
  if (!parsed.success) {
    for (const e of parsed.error.issues) {
      issues.push({ level: 'error', path: e.path.join('.'), message: e.message });
    }
    return { issues };
  }
  const set = parsed.data as QuestionSet;
  const unitIds = new Set(set.units.map((u) => u.id));
  const seen = new Set<string>();
  const perUnit = new Map<string, number>();
  set.items.forEach((it, i) => {
    const p = `items.${i} (${it.id})`;
    if (seen.has(it.id)) issues.push({ level: 'error', path: p, message: `duplicate item id "${it.id}"` });
    seen.add(it.id);
    if (!unitIds.has(it.unit)) issues.push({ level: 'error', path: p, message: `unknown unit "${it.unit}"` });
    perUnit.set(it.unit, (perUnit.get(it.unit) ?? 0) + 1);
    if (it.type === 'mcq' && it.answer >= it.choices.length)
      issues.push({ level: 'error', path: p, message: `answer index ${it.answer} out of range` });
    if (it.type === 'multi' && it.answers.some((a) => a >= it.choices.length))
      issues.push({ level: 'error', path: p, message: 'an answer index is out of range' });
    if ((it.type === 'mcq' || it.type === 'multi') && new Set(it.choices).size !== it.choices.length)
      issues.push({ level: 'warning', path: p, message: 'duplicate choices' });
    if (it.type === 'numeric' && Number.isNaN(it.answer))
      issues.push({ level: 'error', path: p, message: 'answer is NaN' });
  });
  const seenUnits = new Set<string>();
  for (const u of set.units) {
    if (seenUnits.has(u.id)) issues.push({ level: 'error', path: `units`, message: `duplicate unit id "${u.id}"` });
    seenUnits.add(u.id);
    const n = perUnit.get(u.id) ?? 0;
    if (n === 0) issues.push({ level: 'warning', path: `units.${u.id}`, message: 'unit has no items' });
    else if (n < 4) issues.push({ level: 'warning', path: `units.${u.id}`, message: `only ${n} items (games work best with 4+)` });
  }
  const terms = set.items.filter((i) => i.type === 'term').length;
  if (terms > 0 && terms < 4)
    issues.push({ level: 'warning', path: 'items', message: 'fewer than 4 term items; term→MCQ distractors will borrow from other item types' });
  return { set: issues.some((i) => i.level === 'error') ? undefined : set, issues };
}
