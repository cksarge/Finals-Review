export function ProgressRing({ value, size = 56, stroke = 6, color = 'var(--accent)', label }: { value: number; size?: number; stroke?: number; color?: string; label?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--line)" strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none"
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dashoffset .6s cubic-bezier(.2,.8,.2,1)' }} />
      </svg>
      <span className="ring-label" style={{ fontSize: size * 0.26 }}>{label ?? `${Math.round(v * 100)}%`}</span>
    </div>
  );
}

/** Stacked bar showing new / learning / familiar / mastered counts. */
export function MasteryBar({ counts }: { counts: { new: number; learning: number; familiar: number; mastered: number } }) {
  const total = counts.new + counts.learning + counts.familiar + counts.mastered || 1;
  return (
    <div className="mbar" title={`${counts.mastered} mastered · ${counts.familiar} familiar · ${counts.learning} learning · ${counts.new} new`}>
      <span className="m-mastered" style={{ width: `${(counts.mastered / total) * 100}%` }} />
      <span className="m-familiar" style={{ width: `${(counts.familiar / total) * 100}%` }} />
      <span className="m-learning" style={{ width: `${(counts.learning / total) * 100}%` }} />
    </div>
  );
}
