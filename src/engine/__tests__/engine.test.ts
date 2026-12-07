import { describe, expect, it } from 'vitest';
import { gradeText, gradeNumeric, parseNumber, parseCloze, normalize } from '../grading';
import { nextStat, level } from '../srs';
import { toQuestion, makeCtx, asCard, asPair } from '../question';
import { gradeResponse } from '../gradeQuestion';
import { validateSet, type QuestionSet } from '../schema';
import sample from './fixtures/sample-set.json';

describe('grading', () => {
  it('ignores case, accents, articles, punctuation', () => {
    expect(gradeText('MITOCHONDRIA', ['Mitochondria'])).toBe('correct');
    expect(gradeText('la cancion', ['la canción'])).toBe('close');
    expect(gradeText('cancion', ['la canción', 'canción'])).toBe('close');
    expect(gradeText('canción', ['la canción', 'canción'])).toBe('correct');
    expect(gradeText('the nucleus.', ['Nucleus'])).toBe('correct');
  });
  it('forgives small typos as close', () => {
    expect(gradeText('mitocondria', ['Mitochondria'])).toBe('close');
    expect(gradeText('ribosme', ['Ribosome'])).toBe('close');
    expect(gradeText('lysosome', ['Ribosome'])).toBe('wrong');
  });
  it('no typo tolerance for very short answers', () => {
    expect(gradeText('Ne', ['Na'])).toBe('wrong');
  });
  it('strict accents', () => {
    expect(gradeText('donde esta el bano', ['¿Dónde está el baño?'], { strictAccents: true, lenient: false })).toBe('close');
    expect(gradeText('¿Dónde está el baño?', ['¿Dónde está el baño?'], { strictAccents: true })).toBe('correct');
  });
  it('parses numbers in many formats', () => {
    expect(parseNumber('42')).toBe(42);
    expect(parseNumber('1/3')).toBeCloseTo(0.3333, 3);
    expect(parseNumber('6.02e23')).toBeCloseTo(6.02e23, -20);
    expect(parseNumber('6.02 x 10^23')).toBeCloseTo(6.02e23, -20);
    expect(parseNumber('1,000')).toBe(1000);
    expect(parseNumber('12 m/s')).toBe(12);
    expect(parseNumber('abc')).toBeNull();
  });
  it('numeric tolerance', () => {
    expect(gradeNumeric('0.333', 0.3333, 0.005)).toBe('correct');
    expect(gradeNumeric('1/3', 0.3333, 0.005)).toBe('correct');
    expect(gradeNumeric('0.3', 0.3333, 0.005)).toBe('wrong');
    expect(gradeNumeric('101', 100)).toBe('correct'); // default 1%
  });
  it('cloze parsing', () => {
    const c = parseCloze('A {{b|bee}} c {{d}}.');
    expect(c.blanks).toEqual([['b', 'bee'], ['d']]);
    expect(c.parts).toEqual(['A ', ' c ', '.']);
  });
  it('normalize strips latex', () => {
    expect(normalize('$PV = nRT$')).toBe('pv = nrt');
  });
});

describe('srs', () => {
  it('climbs on correct and drops on wrong', () => {
    let s = nextStat(undefined, true);
    expect(s.box).toBe(1);
    s = nextStat(nextStat(nextStat(nextStat(s, true), true), true), true);
    expect(s.box).toBe(5);
    expect(level(s)).toBe('mastered');
    s = nextStat(s, false);
    expect(s.box).toBe(1);
    expect(level(s)).toBe('learning');
  });
});

describe('sample set + adapters', () => {
  const { set, issues } = validateSet(sample);
  it('validates', () => {
    expect(issues.filter((i) => i.level === 'error')).toEqual([]);
    expect(set).toBeDefined();
  });
  const s = set as QuestionSet;
  const ctx = makeCtx(s);
  it('every item produces a native question, card', () => {
    for (const it of s.items) {
      expect(toQuestion(it, ctx)).not.toBeNull();
      expect(asCard(it).front.length).toBeGreaterThan(0);
    }
  });
  it('term → choice has 4 unique options incl. the answer', () => {
    const it = s.items.find((i) => i.type === 'term')!;
    for (let k = 0; k < 20; k++) {
      const q = toQuestion(it, ctx, { prefer: 'choice', direction: 'definition' })!;
      expect(q.kind).toBe('choice');
      expect(new Set(q.choices).size).toBe(q.choices!.length);
      expect(q.choices!.length).toBe(4);
      expect(q.choices![q.correct![0]]).toBe(q.answerText);
      expect(gradeResponse(q, q.correct![0]).correct).toBe(true);
    }
  });
  it('numeric → choice includes the answer', () => {
    const it = s.items.find((i) => i.type === 'numeric')!;
    const q = toQuestion(it, ctx, { prefer: 'choice' })!;
    expect(q.choices).toContain(q.answerText);
  });
  it('order and cloze grading', () => {
    const o = toQuestion(s.items.find((i) => i.type === 'order')!, ctx)!;
    expect(gradeResponse(o, o.sequence!).correct).toBe(true);
    expect(gradeResponse(o, [...o.sequence!].reverse()).correct).toBe(false);
    const c = toQuestion(s.items.find((i) => i.type === 'cloze')!, ctx)!;
    expect(gradeResponse(c, c.cloze!.blanks.map((b) => b[0])).correct).toBe(true);
  });
  it('multi requires the exact set', () => {
    const q = toQuestion(s.items.find((i) => i.type === 'multi')!, ctx)!;
    expect(gradeResponse(q, q.correct!).correct).toBe(true);
    expect(gradeResponse(q, q.correct!.slice(1)).correct).toBe(false);
  });
  it('pairs exist for terms', () => {
    expect(s.items.filter((i) => asPair(i)).length).toBeGreaterThan(20);
  });
});

describe('validation catches mistakes', () => {
  it('reports bad answer index, unknown unit, duplicate ids', () => {
    const bad = {
      id: 'x', title: 'X', subject: 'S', units: [{ id: 'u', title: 'U' }],
      items: [
        { id: 'a', unit: 'u', type: 'mcq', prompt: 'p', choices: ['a', 'b'], answer: 5 },
        { id: 'a', unit: 'nope', type: 'tf', prompt: 'p', answer: true },
      ],
    };
    const { set, issues } = validateSet(bad);
    expect(set).toBeUndefined();
    const msgs = issues.map((i) => i.message).join(' | ');
    expect(msgs).toMatch(/out of range/);
    expect(msgs).toMatch(/unknown unit/);
    expect(msgs).toMatch(/duplicate item id/);
  });
});
