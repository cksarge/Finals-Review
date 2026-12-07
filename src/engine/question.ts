/**
 * Adapter layer: turns any set Item into the runtime Question shape a mode needs.
 * Modes never read raw items directly, so every item type works across modes.
 */
import type { Item, QuestionSet } from './schema';
import { parseCloze, normalize } from './grading';
import { shuffle, sample } from './random';

export type QKind = 'choice' | 'multi' | 'tf' | 'typed' | 'numeric' | 'order' | 'cloze';

export interface Question {
  key: string;
  itemId: string;
  setId: string;
  unit: string;
  kind: QKind;
  prompt: string;
  /** Small label above the prompt, e.g. "Define" or "Which term matches?" */
  cue?: string;
  choices?: string[];
  correct?: number[];
  accept?: string[];
  lenient?: boolean;
  strictAccents?: boolean;
  answer?: number;
  tolerance?: number;
  unitLabel?: string;
  sequence?: string[];
  cloze?: { parts: string[]; blanks: string[][] };
  /** Human-readable correct answer (rich text). */
  answerText: string;
  explanation?: string;
  hint?: string;
  image?: string;
  difficulty: number;
}

export type Prefer = 'choice' | 'typed' | 'native';
export type TermDirection = 'term' | 'definition' | 'mixed';

export interface AdaptOpts {
  prefer?: Prefer;
  /** For term items: which side is shown as the prompt. 'definition' = show definition, answer is the term. */
  direction?: TermDirection;
  /** Max choices for choice questions. */
  nChoices?: number;
}

export function formatNumber(n: number): string {
  if (Number.isInteger(n) && Math.abs(n) < 1e9) return String(n);
  const abs = Math.abs(n);
  if (abs !== 0 && (abs < 1e-3 || abs >= 1e9)) {
    const [m, e] = n.toExponential(3).split('e');
    return `${Number(m)} × 10^${Number(e)}`;
  }
  return String(Number(n.toPrecision(4)));
}

/** The "answer string" an item yields, used for distractor pools and pairs. */
export function answerString(it: Item): string | null {
  switch (it.type) {
    case 'term': return it.term;
    case 'mcq': return it.choices[it.answer];
    case 'short': return it.accept[0];
    case 'numeric': return formatNumber(it.answer) + (it.unitLabel ? ` ${it.unitLabel}` : '');
    case 'cloze': { const b = parseCloze(it.text).blanks; return b.length === 1 ? b[0][0] : null; }
    default: return null;
  }
}

/** Flashcard front/back for any item. */
export function asCard(it: Item, front: 'term' | 'definition' = 'term'): { front: string; back: string } {
  switch (it.type) {
    case 'term': return front === 'term' ? { front: it.term, back: it.definition } : { front: it.definition, back: it.term };
    case 'mcq': return { front: it.prompt, back: it.choices[it.answer] };
    case 'multi': return { front: it.prompt, back: it.answers.map((a) => '• ' + it.choices[a]).join('\n') };
    case 'tf': return { front: it.prompt, back: it.answer ? '**True**' : '**False**' };
    case 'short': return { front: it.prompt, back: it.accept[0] };
    case 'numeric': return { front: it.prompt, back: formatNumber(it.answer) + (it.unitLabel ? ` ${it.unitLabel}` : '') };
    case 'order': return { front: it.prompt, back: it.sequence.map((s, i) => `${i + 1}. ${s}`).join('\n') };
    case 'cloze': {
      const { parts, blanks } = parseCloze(it.text);
      return {
        front: parts.map((p, i) => p + (i < blanks.length ? '_____' : '')).join(''),
        back: parts.map((p, i) => p + (i < blanks.length ? `**${blanks[i][0]}**` : '')).join(''),
      };
    }
  }
}

/** Term/definition pair for matching games. Null if the item can't be a short pair. */
export function asPair(it: Item): { left: string; right: string } | null {
  switch (it.type) {
    case 'term': return { left: it.term, right: it.definition };
    case 'short': return { left: it.prompt, right: it.accept[0] };
    case 'numeric': return { left: it.prompt, right: answerString(it)! };
    case 'mcq': return it.prompt.length < 140 ? { left: it.prompt, right: it.choices[it.answer] } : null;
    default: return null;
  }
}

function numericDistractors(ans: number): number[] {
  const cands = [ans * 2, ans / 2, ans * 10, ans / 10, -ans, ans + 1, ans - 1, ans * 1.5, ans + 10, ans * 3];
  const out: number[] = [];
  for (const c of shuffle(cands)) {
    const f = formatNumber(c);
    if (f !== formatNumber(ans) && !out.some((o) => formatNumber(o) === f)) out.push(c);
    if (out.length >= 5) break;
  }
  return out;
}

/** Pick distractor strings: same unit first, then rest of the set. */
function pickDistractors(correct: string, pool: string[], samePool: string[], n: number): string[] {
  const norm = normalize(correct);
  const used = new Set([norm]);
  const out: string[] = [];
  for (const src of [shuffle(samePool), pool]) {
    for (const s of src) {
      const k = normalize(s);
      if (used.has(k)) continue;
      used.add(k);
      out.push(s);
      if (out.length >= n) return out;
    }
  }
  return out;
}

export interface AdaptCtx { set: QuestionSet; items: Item[] }

/** Build distractor pools for a set once per session. */
export function makeCtx(set: QuestionSet): AdaptCtx { return { set, items: set.items }; }

const isNumeric = (x: string) => /^[-+$]?\s*[\d.,]+/.test(x.trim());

/**
 * Candidate distractors ranked by plausibility: same unit, same kind of answer
 * (term vs. phrase vs. number), and similar length score higher.
 */
function poolFor(ctx: AdaptCtx, it: Item, side: 'term' | 'definition'): { all: string[]; same: string[] } {
  const correct = side === 'term' ? answerString(it) ?? '' : it.type === 'term' ? it.definition : '';
  const scored: { s: string; score: number }[] = [];
  for (const o of ctx.items) {
    if (o.id === it.id) continue;
    let s: string | null;
    if (o.type === 'term') s = side === 'term' ? o.term : o.definition;
    else s = side === 'term' ? answerString(o) : null;
    if (!s) continue;
    if (it.type === 'numeric' && o.type !== 'numeric') continue;
    let score = Math.random() * 1.5;
    if (o.unit === it.unit) score += 2;
    if ((o.type === 'term') === (it.type === 'term')) score += 2;
    if (o.type === it.type) score += 1;
    if (isNumeric(s) === isNumeric(correct)) score += 2; else score -= 3;
    const ratio = (s.length + 4) / (correct.length + 4);
    if (ratio > 0.5 && ratio < 2) score += 1;
    scored.push({ s, score });
  }
  scored.sort((x, y) => y.score - x.score);
  return { all: scored.map((x) => x.s), same: [] };
}

function choiceQ(base: Omit<Question, 'kind' | 'choices' | 'correct'>, correct: string, distractors: string[], n: number): Question {
  const opts = shuffle([correct, ...distractors.slice(0, n - 1)]);
  return { ...base, kind: 'choice', choices: opts, correct: [opts.indexOf(correct)] };
}

let keyCounter = 0;

/**
 * Convert an item into a Question.
 * Returns null when the item can't satisfy a strict preference (e.g. 'order' as 'choice').
 */
export function toQuestion(it: Item, ctx: AdaptCtx, opts: AdaptOpts = {}): Question | null {
  const prefer = opts.prefer ?? 'native';
  const n = opts.nChoices ?? 4;
  const base = {
    key: `${it.id}#${keyCounter++}`,
    itemId: it.id,
    setId: ctx.set.id,
    unit: it.unit,
    explanation: it.explanation,
    hint: it.hint,
    image: it.image,
    difficulty: it.difficulty ?? 2,
  };

  switch (it.type) {
    case 'term': {
      const dir = opts.direction === 'mixed' || !opts.direction
        ? (Math.random() < 0.7 ? 'definition' : 'term')
        : opts.direction;
      if (prefer === 'typed') {
        return {
          ...base, kind: 'typed', cue: 'Name the term', prompt: it.definition,
          accept: [it.term, ...(it.accept ?? [])], answerText: it.term, lenient: true,
        };
      }
      if (dir === 'definition') {
        const p = poolFor(ctx, it, 'term');
        const d = pickDistractors(it.term, p.all, p.same, n - 1);
        if (d.length < 1) return null;
        return choiceQ({ ...base, cue: 'Which term matches?', prompt: it.definition, answerText: it.term }, it.term, d, n);
      } else {
        const p = poolFor(ctx, it, 'definition');
        const d = pickDistractors(it.definition, p.all, p.same, n - 1);
        if (d.length < 1) return null;
        return choiceQ({ ...base, cue: 'Pick the definition', prompt: it.term, answerText: it.definition }, it.definition, d, n);
      }
    }
    case 'mcq': {
      if (prefer === 'typed' && it.choices[it.answer].length <= 40 && !/all of|none of|both/i.test(it.choices[it.answer])) {
        return { ...base, kind: 'typed', prompt: it.prompt, accept: [it.choices[it.answer]], answerText: it.choices[it.answer], lenient: true };
      }
      const correct = it.choices[it.answer];
      const others = it.choices.filter((_, i) => i !== it.answer);
      // keep author's choices; trim to n if needed
      const opts2 = shuffle([correct, ...sample(others, Math.min(n - 1, others.length))]);
      return { ...base, kind: 'choice', prompt: it.prompt, choices: opts2, correct: [opts2.indexOf(correct)], answerText: correct };
    }
    case 'multi': {
      if (prefer === 'choice') return null;
      const idx = shuffle(it.choices.map((_, i) => i));
      const choices = idx.map((i) => it.choices[i]);
      const correct = idx.map((orig, pos) => (it.answers.includes(orig) ? pos : -1)).filter((x) => x >= 0);
      return {
        ...base, kind: 'multi', cue: 'Select all that apply', prompt: it.prompt, choices, correct,
        answerText: it.answers.map((a) => it.choices[a]).join('; '),
      };
    }
    case 'tf': {
      if (prefer === 'typed') return null;
      return {
        ...base, kind: 'tf', cue: 'True or false?', prompt: it.prompt, choices: ['True', 'False'],
        correct: [it.answer ? 0 : 1], answerText: it.answer ? 'True' : 'False',
      };
    }
    case 'short': {
      if (prefer === 'choice') {
        const p = poolFor(ctx, it, 'term');
        const d = pickDistractors(it.accept[0], p.all, p.same, n - 1);
        if (d.length < 2) return null;
        return choiceQ({ ...base, prompt: it.prompt, answerText: it.accept[0] }, it.accept[0], d, n);
      }
      return {
        ...base, kind: 'typed', prompt: it.prompt, accept: it.accept, answerText: it.accept[0],
        lenient: it.lenient ?? true, strictAccents: it.strictAccents ?? false,
      };
    }
    case 'numeric': {
      const ans = answerString(it)!;
      if (prefer === 'choice') {
        const d = numericDistractors(it.answer).map((x) => formatNumber(x) + (it.unitLabel ? ` ${it.unitLabel}` : ''));
        return choiceQ({ ...base, prompt: it.prompt, answerText: ans }, ans, d, n);
      }
      return {
        ...base, kind: 'numeric', prompt: it.prompt, answer: it.answer, tolerance: it.tolerance,
        unitLabel: it.unitLabel, answerText: ans,
      };
    }
    case 'order': {
      if (prefer === 'choice' || prefer === 'typed') return null;
      return {
        ...base, kind: 'order', cue: 'Put in order', prompt: it.prompt, sequence: it.sequence,
        answerText: it.sequence.map((s, i) => `${i + 1}. ${s}`).join('  '),
      };
    }
    case 'cloze': {
      const cz = parseCloze(it.text);
      const full = cz.parts.map((p, i) => p + (i < cz.blanks.length ? `**${cz.blanks[i][0]}**` : '')).join('');
      if (prefer === 'choice' || prefer === 'typed') {
        // blank out one random blank, fill the rest
        const bi = Math.floor(Math.random() * cz.blanks.length);
        const prompt = cz.parts.map((p, i) => p + (i < cz.blanks.length ? (i === bi ? '_____' : cz.blanks[i][0]) : '')).join('');
        const correct = cz.blanks[bi][0];
        if (prefer === 'typed') {
          return { ...base, kind: 'typed', cue: 'Fill in the blank', prompt, accept: cz.blanks[bi], answerText: correct, lenient: true };
        }
        const p = poolFor(ctx, it, 'term');
        const otherBlanks = ctx.items.flatMap((o) => (o.type === 'cloze' && o.id !== it.id ? parseCloze(o.text).blanks.map((b) => b[0]) : []));
        const d = pickDistractors(correct, p.all, [...otherBlanks, ...p.same], n - 1);
        if (d.length < 2) return null;
        return choiceQ({ ...base, cue: 'Fill in the blank', prompt, answerText: correct }, correct, d, n);
      }
      return { ...base, kind: 'cloze', cue: 'Fill in the blanks', prompt: it.text, cloze: cz, answerText: full };
    }
  }
}

/** Kinds a mode can render. */
export function questionsFor(ctx: AdaptCtx, items: Item[], opts: AdaptOpts): Question[] {
  return items.map((it) => toQuestion(it, ctx, opts)).filter((q): q is Question => q !== null);
}

/** Whether an item can be shown as a multiple-choice question. */
export function canChoice(it: Item): boolean {
  return it.type !== 'order' && it.type !== 'multi';
}
/** Whether an item can be answered by typing a short answer. */
export function canType(it: Item): boolean {
  return it.type === 'term' || it.type === 'short' || it.type === 'numeric' || it.type === 'cloze' ||
    (it.type === 'mcq' && it.choices[it.answer].length <= 40);
}
