/** Answer grading: text normalization, typo tolerance, numeric parsing. */

export function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Remove LaTeX delimiters + markdown so typed answers compare against plain text. */
export function plain(s: string): string {
  return s
    .replace(/\$\$?([^$]*)\$\$?/g, '$1')
    .replace(/\\(text|mathrm|mathbf)\{([^}]*)\}/g, '$2')
    .replace(/[*_`]/g, '');
}

export function normalize(s: string, keepAccents = false): string {
  let t = plain(s).toLowerCase().trim();
  if (!keepAccents) t = stripAccents(t);
  return t
    .replace(/[’‘]/g, "'")
    .replace(/[^\p{L}\p{N}\s'.\-+/^=%]/gu, ' ') // drop most punctuation
    .replace(/\.(?!\d)/g, ' ') // periods only matter inside numbers
    .replace(/\b(the|a|an)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

export type Verdict = 'correct' | 'close' | 'wrong';

/** How many typos to forgive for an answer of a given length. */
function typoBudget(len: number): number {
  if (len <= 3) return 0;
  if (len <= 6) return 1;
  if (len <= 12) return 2;
  return 3;
}

export interface TextGradeOpts { lenient?: boolean; strictAccents?: boolean }

/**
 * Grade a typed answer against a list of accepted answers.
 * 'close' = accepted, but with a typo (UI shows the right spelling).
 */
export function gradeText(input: string, accepted: string[], opts: TextGradeOpts = {}): Verdict {
  const lenient = opts.lenient ?? true;
  const strict = opts.strictAccents ?? false;
  const got = normalize(input, strict);
  if (!got) return 'wrong';
  let best: Verdict = 'wrong';
  for (const a of accepted) {
    const want = normalize(a, strict);
    if (got === want) {
      // right letters but missing/wrong accents: give credit, but flag the spelling
      if (!strict && normalize(input, true) !== normalize(a, true)) { best = 'close'; continue; }
      return 'correct';
    }
    // accent-only mismatch when strict accents are required -> close (counted as wrong but shown kindly)
    if (strict && stripAccents(got) === stripAccents(want)) { best = 'close'; continue; }
    if (lenient && levenshtein(got, want) <= typoBudget(want.length)) best = 'close';
    // numeric-looking accepted answer: compare numerically
    const n1 = parseNumber(input), n2 = parseNumber(a);
    if (n1 !== null && n2 !== null && Math.abs(n1 - n2) <= Math.max(1e-9, Math.abs(n2) * 1e-6)) return 'correct';
  }
  return best;
}

/** Whether a verdict earns credit. Strict-accent near-misses do not. */
export function isCredit(v: Verdict, strictAccents = false): boolean {
  return v === 'correct' || (v === 'close' && !strictAccents);
}

/**
 * Parse numbers like "42", "-3.5", "1/3", "6.02e23", "6.02 x 10^23", "6.02*10^-3", "1,000", "50%".
 */
export function parseNumber(raw: string): number | null {
  let s = raw.trim().toLowerCase().replace(/,/g, '').replace(/\s+/g, '').replace(/−/g, '-');
  if (!s) return null;
  // strip trailing unit text like "m/s" when a number precedes it
  const pct = s.endsWith('%');
  if (pct) s = s.slice(0, -1);
  const sci = s.match(/^([-+]?\d*\.?\d+)(?:[x×*·]10\^?\(?([-+]?\d+)\)?)$/);
  if (sci) return Number(sci[1]) * 10 ** Number(sci[2]);
  const frac = s.match(/^([-+]?\d*\.?\d+)\/([-+]?\d*\.?\d+)$/);
  if (frac) { const d = Number(frac[2]); return d === 0 ? null : Number(frac[1]) / d; }
  const lead = s.match(/^[-+]?(\d*\.?\d+)(e[-+]?\d+)?/);
  if (!lead) return null;
  const n = Number(lead[0]);
  if (!Number.isFinite(n)) return null;
  return pct ? n / 100 : n;
}

export function gradeNumeric(input: string, answer: number, tolerance?: number): Verdict {
  const n = parseNumber(input);
  if (n === null) return 'wrong';
  const tol = tolerance ?? (answer === 0 ? 0.01 : Math.abs(answer) * 0.01);
  if (Math.abs(n - answer) <= tol + 1e-12) return 'correct';
  return 'wrong';
}

/** Parse "{{a|b}}" blanks out of cloze text. */
export function parseCloze(text: string): { parts: string[]; blanks: string[][] } {
  const parts: string[] = [];
  const blanks: string[][] = [];
  let last = 0;
  for (const m of text.matchAll(/\{\{(.+?)\}\}/g)) {
    parts.push(text.slice(last, m.index));
    blanks.push(m[1].split('|').map((x) => x.trim()));
    last = m.index! + m[0].length;
  }
  parts.push(text.slice(last));
  return { parts, blanks };
}
