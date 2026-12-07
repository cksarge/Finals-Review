import { useEffect, useMemo, useRef, useState } from 'react';
import type { ModeProps } from '../../modes/types';
import { toQuestion, type Prefer } from '../../engine/question';
import { QuestionView } from '../../components/QuestionView';
import { Rich } from '../../components/Rich';
import { gradeResponse, isAnswered, type GradeResult, type Response } from '../../engine/gradeQuestion';

function fmt(s: number) {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

export default function Test({ ctx, items, options, rec, onFinish }: ModeProps) {
  const prefer = (options.style as Prefer) ?? 'native';
  const limit = Number(options.time ?? 0) * 60;
  const qs = useMemo(() => items
    .map((it) => toQuestion(it, ctx, { prefer, direction: 'mixed' }) ?? toQuestion(it, ctx, { prefer: 'native' }))
    .filter((q) => q !== null), [items, ctx, prefer]);
  const [answers, setAnswers] = useState<Response[]>(() => qs.map(() => null));
  const [graded, setGraded] = useState<GradeResult[] | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const started = useRef(Date.now());

  useEffect(() => {
    if (graded) return;
    const t = setInterval(() => setElapsed((Date.now() - started.current) / 1000), 250);
    return () => clearInterval(t);
  }, [graded]);

  const submit = () => {
    const g = qs.map((q, i) => gradeResponse(q, answers[i]));
    g.forEach((r, i) => rec.record(qs[i], r.correct, 12));
    setGraded(g);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => { if (limit && elapsed >= limit && !graded) submit(); });

  const answeredCount = answers.filter((a, i) => isAnswered(qs[i], a)).length;
  const correct = graded?.filter((g) => g.correct).length ?? 0;
  const pct = graded ? Math.round((correct / qs.length) * 100) : 0;
  const remaining = limit ? Math.max(0, limit - elapsed) : null;

  const finish = () => onFinish({
    score: pct, scoreLabel: `${pct}%`, win: pct >= 90,
    headline: pct >= 90 ? 'Exam-ready!' : pct >= 75 ? 'Solid score' : pct >= 60 ? 'Passing — keep going' : 'More review needed',
    sub: `${correct}/${qs.length} correct in ${fmt(elapsed)}`,
    stats: [{ label: 'Time', value: fmt(elapsed) }],
  });

  return (
    <div className="test-wrap">
      <aside className="test-nav">
        <div className={`test-clock ${remaining !== null && remaining < 60 ? 'urgent' : ''}`}>{remaining !== null ? fmt(remaining) : fmt(elapsed)}</div>
        {graded ? (
          <div className="test-grade"><b>{pct}%</b><span>{correct}/{qs.length}</span></div>
        ) : <div className="muted small">{answeredCount}/{qs.length} answered</div>}
        <div className="test-dots">
          {qs.map((q, i) => (
            <button key={q.key}
              className={`tdot ${graded ? (graded[i].correct ? 'good' : 'bad') : isAnswered(q, answers[i]) ? 'done' : ''}`}
              onClick={() => refs.current[i]?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>{i + 1}</button>
          ))}
        </div>
        {graded
          ? <button className="btn btn-primary" onClick={finish}>See results</button>
          : <button className="btn btn-primary" onClick={() => { if (answeredCount < qs.length && !confirm(`${qs.length - answeredCount} unanswered. Submit anyway?`)) return; submit(); }}>Submit test</button>}
      </aside>
      <div className="test-qs">
        {qs.map((q, i) => (
          <div key={q.key} ref={(el) => { refs.current[i] = el; }} className={`study-card test-q ${graded ? (graded[i].correct ? 'good' : 'bad') : ''}`}>
            <div className="test-qnum">{i + 1}</div>
            <QuestionView q={q} feedback="none" autoFocus={false} value={answers[i]}
              onChange={(r) => setAnswers((a) => { const n = [...a]; n[i] = r; return n; })}
              reveal={graded ? graded[i] : null} disabled={!!graded} />
            {graded && !graded[i].correct && (
              <div className="feedback bad"><div className="feedback-answer">Answer: <Rich text={q.answerText} /></div>
                {q.explanation && <Rich as="div" className="feedback-expl" text={q.explanation} />}</div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
