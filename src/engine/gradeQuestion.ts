import type { Question } from './question';
import { gradeText, gradeNumeric, isCredit, type Verdict } from './grading';

export type Response = number | number[] | string | string[] | null;

export interface GradeResult {
  correct: boolean;
  verdict: Verdict;
  /** Per-part correctness for order/cloze/multi. */
  parts?: boolean[];
}

export function gradeResponse(q: Question, r: Response): GradeResult {
  const wrong: GradeResult = { correct: false, verdict: 'wrong' };
  if (r === null || r === undefined) return wrong;
  switch (q.kind) {
    case 'choice':
    case 'tf': {
      const ok = q.correct!.includes(r as number);
      return { correct: ok, verdict: ok ? 'correct' : 'wrong' };
    }
    case 'multi': {
      const sel = new Set(r as number[]);
      const parts = q.choices!.map((_, i) => sel.has(i) === q.correct!.includes(i));
      const ok = parts.every(Boolean);
      return { correct: ok, verdict: ok ? 'correct' : 'wrong', parts };
    }
    case 'typed': {
      const v = gradeText(r as string, q.accept!, { lenient: q.lenient, strictAccents: q.strictAccents });
      return { correct: isCredit(v, q.strictAccents), verdict: v };
    }
    case 'numeric': {
      const v = gradeNumeric(r as string, q.answer!, q.tolerance);
      return { correct: v === 'correct', verdict: v };
    }
    case 'order': {
      const arr = r as string[];
      const parts = q.sequence!.map((s, i) => arr[i] === s);
      const ok = parts.every(Boolean);
      return { correct: ok, verdict: ok ? 'correct' : 'wrong', parts };
    }
    case 'cloze': {
      const arr = r as string[];
      const verdicts = q.cloze!.blanks.map((acc, i) => gradeText(arr[i] ?? '', acc, { lenient: true }));
      const parts = verdicts.map((v) => v !== 'wrong');
      const ok = parts.every(Boolean);
      return { correct: ok, verdict: ok ? (verdicts.every((v) => v === 'correct') ? 'correct' : 'close') : 'wrong', parts };
    }
  }
}

export function isAnswered(q: Question, r: Response): boolean {
  if (r === null || r === undefined) return false;
  if (q.kind === 'multi') return (r as number[]).length > 0;
  if (q.kind === 'typed' || q.kind === 'numeric') return (r as string).trim().length > 0;
  if (q.kind === 'cloze') return (r as string[]).some((x) => x?.trim());
  return true;
}
