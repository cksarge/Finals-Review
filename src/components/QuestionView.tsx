import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, Reorder } from 'framer-motion';
import type { Question } from '../engine/question';
import { gradeResponse, isAnswered, type GradeResult, type Response } from '../engine/gradeQuestion';
import { shuffle } from '../engine/random';
import { Rich } from './Rich';
import { sfx } from '../engine/sound';

interface Props {
  q: Question;
  /** instant: grade on submit & show feedback. none: just collect (test mode). */
  feedback?: 'instant' | 'none';
  onSubmit?: (r: GradeResult, response: Response) => void;
  /** Called when the player clicks Continue after feedback. If omitted, no continue button. */
  onContinue?: () => void;
  /** Allow "I was right" override on typed answers. */
  onOverride?: () => void;
  /** Controlled response (test mode). */
  value?: Response;
  onChange?: (r: Response) => void;
  /** Externally-provided result (review screens). */
  reveal?: GradeResult | null;
  compact?: boolean;
  hideCue?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  /** Countdown fraction for games (0..1). */
  timer?: number;
}

const ACCENT_BARS: [RegExp, string[]][] = [
  [/[ñáéíóú¿¡]/i, ['á', 'é', 'í', 'ó', 'ú', 'ñ', 'ü', '¿', '¡']],
  [/[çàèêâôûëïœ]/i, ['à', 'â', 'ç', 'é', 'è', 'ê', 'ë', 'î', 'ï', 'ô', 'ù', 'û', 'œ']],
  [/[äöüß]/i, ['ä', 'ö', 'ü', 'ß']],
];

function accentBar(q: Question): string[] | null {
  const src = (q.accept ?? []).join(' ') + (q.cloze?.blanks.flat().join(' ') ?? '');
  for (const [re, chars] of ACCENT_BARS) if (re.test(src)) return chars;
  return null;
}

function initial(q: Question): Response {
  switch (q.kind) {
    case 'multi': return [];
    case 'typed': case 'numeric': return '';
    case 'order': {
      let s = shuffle(q.sequence!);
      for (let i = 0; i < 5 && s.every((x, j) => x === q.sequence![j]); i++) s = shuffle(q.sequence!);
      return s;
    }
    case 'cloze': return q.cloze!.blanks.map(() => '');
    default: return null;
  }
}

export function QuestionView({ q, feedback = 'instant', onSubmit, onContinue, onOverride, value, onChange, reveal, compact, hideCue, disabled, autoFocus = true, timer }: Props) {
  const controlled = value !== undefined;
  const [local, setLocal] = useState<Response>(() => initial(q));
  const [result, setResult] = useState<GradeResult | null>(null);
  const [overridden, setOverridden] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const contRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { setLocal(initial(q)); setResult(null); setOverridden(false); }, [q.key]);
  useEffect(() => {
    if (controlled && value === null && (q.kind === 'order' || q.kind === 'cloze' || q.kind === 'multi')) onChange?.(initial(q));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.key]);

  const response = controlled ? value! : local;
  const shown = reveal ?? result;
  const locked = !!shown || disabled;
  const bar = useMemo(() => accentBar(q), [q.key]);

  const set = (r: Response) => { if (controlled) onChange?.(r); else setLocal(r); };

  const submit = (r: Response = response) => {
    if (locked) return;
    if (feedback === 'none') { set(r); return; }
    if (!isAnswered(q, r)) return;
    const g = gradeResponse(q, r);
    setResult(g);
    set(r);
    if (g.correct) sfx.correct(); else sfx.wrong();
    onSubmit?.(g, r);
  };

  useEffect(() => {
    if (result && onContinue) setTimeout(() => contRef.current?.focus(), 30);
  }, [result, onContinue]);

  // keyboard shortcuts for choice questions
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (feedback === 'none') return; // many questions on screen (test mode): no global shortcuts
      if (result && onContinue && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onContinue(); return; }
      if (locked) return;
      if (q.kind === 'choice' || q.kind === 'tf') {
        const n = Number(e.key);
        if (n >= 1 && n <= q.choices!.length) { e.preventDefault(); submit(n - 1); }
        if (q.kind === 'tf' && (e.key === 't' || e.key === 'f')) submit(e.key === 't' ? 0 : 1);
      }
      if (q.kind === 'multi') {
        const n = Number(e.key);
        if (n >= 1 && n <= q.choices!.length) toggleMulti(n - 1);
        if (e.key === 'Enter') submit();
      }
      if (q.kind === 'order' && e.key === 'Enter') submit();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const toggleMulti = (i: number) => {
    const cur = new Set(response as number[]);
    if (cur.has(i)) cur.delete(i); else cur.add(i);
    set([...cur]);
    sfx.click();
  };

  const insertChar = (ch: string, idx?: number) => {
    const el = inputRef.current;
    if (q.kind === 'cloze' && idx !== undefined) {
      const arr = [...(response as string[])];
      arr[idx] = (arr[idx] ?? '') + ch;
      set(arr);
      return;
    }
    const cur = (response as string) ?? '';
    if (el && el.selectionStart !== null) {
      const s = el.selectionStart, e = el.selectionEnd ?? s;
      set(cur.slice(0, s) + ch + cur.slice(e));
      requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + 1, s + 1); });
    } else set(cur + ch);
  };
  const [lastCloze, setLastCloze] = useState(0);

  const choiceState = (i: number): string => {
    if (!shown) {
      if (q.kind === 'multi') return (response as number[]).includes(i) ? 'selected' : '';
      return response === i && feedback === 'none' ? 'selected' : '';
    }
    const isCorrect = q.correct!.includes(i);
    const picked = q.kind === 'multi' ? (response as number[]).includes(i) : response === i;
    if (isCorrect) return picked ? 'correct' : 'missed';
    return picked ? 'wrong' : 'dim';
  };

  const verdictClass = shown ? (shown.correct || overridden ? 'good' : 'bad') : '';

  return (
    <div className={`qv ${compact ? 'qv-compact' : ''} ${verdictClass ? 'qv-' + verdictClass : ''}`}>
      {timer !== undefined && <div className="qv-timer"><span style={{ transform: `scaleX(${Math.max(0, timer)})` }} /></div>}
      {!hideCue && q.cue && <div className="qv-cue">{q.cue}</div>}
      {q.kind !== 'cloze' && <Rich as="div" className="qv-prompt" text={q.prompt} />}
      {q.image && <img className="qv-img" src={q.image} alt="" />}

      {(q.kind === 'choice' || q.kind === 'tf' || q.kind === 'multi') && (
        <div className={`choices ${q.kind === 'tf' ? 'choices-tf' : ''} ${q.choices!.every((c) => c.length < 28) ? 'choices-grid' : ''}`}>
          {q.choices!.map((c, i) => (
            <motion.button key={i} className={`choice ${choiceState(i)}`} disabled={locked}
              whileTap={locked ? undefined : { scale: 0.97 }}
              animate={shown && choiceState(i) === 'wrong' ? { x: [0, -8, 8, -5, 5, 0] } : {}}
              transition={{ duration: 0.35 }}
              onClick={() => (q.kind === 'multi' ? toggleMulti(i) : feedback === 'none' ? set(i) : submit(i))}>
              <span className="choice-key">{q.kind === 'tf' ? (i === 0 ? 'T' : 'F') : i + 1}</span>
              <Rich text={c} />
              {q.kind === 'multi' && <span className="choice-check">{(response as number[]).includes(i) ? '✓' : ''}</span>}
            </motion.button>
          ))}
        </div>
      )}
      {q.kind === 'multi' && feedback === 'instant' && !shown && (
        <button className="btn btn-primary qv-submit" disabled={!(response as number[]).length} onClick={() => submit()}>Check</button>
      )}

      {(q.kind === 'typed' || q.kind === 'numeric') && (
        <form className="typed" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <div className="typed-row">
            <input ref={inputRef} className={`input input-lg ${shown ? (shown.correct ? 'good' : 'bad') : ''}`}
              value={(response as string) ?? ''} disabled={locked} autoFocus={autoFocus}
              inputMode={q.kind === 'numeric' ? 'decimal' : 'text'} autoComplete="off" autoCapitalize="off" spellCheck={false}
              placeholder={q.kind === 'numeric' ? 'Enter a number' + (q.unitLabel ? ` (${q.unitLabel})` : '') : 'Type your answer'}
              onChange={(e) => set(e.target.value)} />
            {feedback === 'instant' && !shown && <button className="btn btn-primary" type="submit" disabled={!isAnswered(q, response)}>Check</button>}
          </div>
          {bar && !locked && (
            <div className="accent-bar">
              {bar.map((ch) => <button type="button" key={ch} className="accent-key" onMouseDown={(e) => e.preventDefault()} onClick={() => insertChar(ch)}>{ch}</button>)}
            </div>
          )}
          {q.kind === 'numeric' && !locked && <div className="hint-line">Fractions (1/3) and scientific notation (6.02e23 or 6.02x10^23) work.</div>}
        </form>
      )}

      {q.kind === 'order' && (
        <div className="order">
          {shown ? (
            <ol className="order-list">
              {(response as string[]).map((s, i) => (
                <li key={s} className={`order-item ${shown.parts?.[i] ? 'correct' : 'wrong'}`}>
                  <span className="order-n">{i + 1}</span><Rich text={s} />
                  {!shown.parts?.[i] && <span className="order-fix">→ should be #{q.sequence!.indexOf(s) + 1}</span>}
                </li>
              ))}
            </ol>
          ) : (
            <Reorder.Group axis="y" values={(response as string[]) ?? []} onReorder={(v) => set(v)} className="order-list">
              {((response as string[]) ?? []).map((s, i, arr) => (
                <Reorder.Item key={s} value={s} className="order-item draggable">
                  <span className="order-n">{i + 1}</span>
                  <Rich text={s} />
                  <span className="order-btns">
                    <button type="button" disabled={i === 0} onClick={() => { const a = [...arr]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; set(a); }}>▲</button>
                    <button type="button" disabled={i === arr.length - 1} onClick={() => { const a = [...arr]; [a[i + 1], a[i]] = [a[i], a[i + 1]]; set(a); }}>▼</button>
                  </span>
                </Reorder.Item>
              ))}
            </Reorder.Group>
          )}
          {feedback === 'instant' && !shown && <button className="btn btn-primary qv-submit" onClick={() => submit()}>Check order</button>}
        </div>
      )}

      {q.kind === 'cloze' && (
        <form className="cloze" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <div className="qv-prompt cloze-text">
            {q.cloze!.parts.map((p, i) => (
              <span key={i}>
                <Rich text={p} />
                {i < q.cloze!.blanks.length && (
                  <span className="cloze-slot">
                    <input className={`cloze-input ${shown ? (shown.parts?.[i] ? 'good' : 'bad') : ''}`} disabled={locked}
                      autoFocus={autoFocus && i === 0} autoComplete="off" spellCheck={false}
                      style={{ width: `${Math.max(5, q.cloze!.blanks[i][0].length + 2)}ch` }}
                      value={(response as string[])?.[i] ?? ''}
                      onFocus={() => setLastCloze(i)}
                      onChange={(e) => { const a = [...((response as string[]) ?? [])]; a[i] = e.target.value; set(a); }} />
                    {shown && !shown.parts?.[i] && <span className="cloze-fix">{q.cloze!.blanks[i][0]}</span>}
                  </span>
                )}
              </span>
            ))}
          </div>
          {bar && !locked && (
            <div className="accent-bar">
              {bar.map((ch) => <button type="button" key={ch} className="accent-key" onMouseDown={(e) => e.preventDefault()} onClick={() => insertChar(ch, lastCloze)}>{ch}</button>)}
            </div>
          )}
          {feedback === 'instant' && !shown && <button className="btn btn-primary qv-submit" type="submit">Check</button>}
        </form>
      )}

      {shown && feedback === 'instant' && (
        <motion.div className={`feedback ${shown.correct || overridden ? 'good' : 'bad'}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <div className="feedback-head">
            <strong>{overridden ? 'Counted as correct' : shown.correct ? (shown.verdict === 'close' ? 'Correct — watch the spelling' : 'Correct!') : 'Not quite'}</strong>
            {onOverride && !shown.correct && !overridden && (q.kind === 'typed' || q.kind === 'numeric' || q.kind === 'cloze') && (
              <button className="link-btn" onClick={() => { setOverridden(true); onOverride(); }}>I was right</button>
            )}
          </div>
          {(!shown.correct || shown.verdict === 'close') && q.kind !== 'order' && q.kind !== 'choice' && q.kind !== 'tf' && q.kind !== 'multi' && (
            <div className="feedback-answer">Answer: <Rich text={q.answerText} /></div>
          )}
          {q.explanation && <Rich as="div" className="feedback-expl" text={q.explanation} />}
          {onContinue && (
            <button ref={contRef} className="btn btn-primary feedback-continue" onClick={onContinue}>Continue <kbd>↵</kbd></button>
          )}
        </motion.div>
      )}
    </div>
  );
}
