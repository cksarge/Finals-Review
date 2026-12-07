import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ModeProps } from '../../modes/types';
import { makeSupply } from '../../engine/supply';
import type { Question } from '../../engine/question';
import { Rich } from '../../components/Rich';
import { HudItem, Hearts, Countdown, ChoiceLegend, CHOICE_COLORS, CHOICE_LABELS } from '../../components/GameKit';
import { sfx } from '../../engine/sound';

const SIZE = 440, R = 165, LIVES = 3, QTIME = 20;
const HIT_TOL = 0.2; // radians

interface Rock { i: number; a: number; alive: boolean }

const norm = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export default function OrbitShooter({ ctx, items, rec, onFinish }: ModeProps) {
  const supply = useMemo(() => makeSupply(items, ctx, { prefer: 'choice', direction: 'definition', nChoices: 4 }, null), [items, ctx]);
  const [q, setQ] = useState<Question>(() => supply.next());
  const [started, setStarted] = useState(false);
  const [aim, setAim] = useState(-Math.PI / 2);
  const [rocks, setRocks] = useState<Rock[]>([]);
  const [laser, setLaser] = useState<{ a: number; len: number; id: number } | null>(null);
  const [booms, setBooms] = useState<{ id: number; x: number; y: number; icon: string }[]>([]);
  const [lives, setLives] = useState(LIVES);
  const [score, setScore] = useState(0);
  const [reveal, setReveal] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(QTIME);
  const spaceRef = useRef<HTMLDivElement>(null);
  const st = useRef({ spin: 0.35, dirSign: 1, over: false, busy: false, lives: LIVES, score: 0, hits: 0, qStart: 0, keys: new Set<string>(), aim: -Math.PI / 2, round: 0 });
  const nid = useRef(0);

  const spawnRocks = (question: Question) => {
    const n = question.choices!.length;
    const off = Math.random() * Math.PI * 2;
    setRocks(Array.from({ length: n }, (_, i) => ({ i, a: off + (i * Math.PI * 2) / n, alive: true })));
    st.current.round++;
    st.current.spin = (0.3 + Math.min(0.5, st.current.hits * 0.04)) * (Math.random() < 0.5 ? -1 : 1);
    st.current.qStart = performance.now();
  };
  useEffect(() => { spawnRocks(q); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const nextQ = () => {
    const nq = supply.next();
    setQ(nq);
    setReveal(null);
    spawnRocks(nq);
    st.current.busy = false;
  };

  const boom = (a: number, icon: string) => {
    const id = ++nid.current;
    setBooms((b) => [...b, { id, x: SIZE / 2 + Math.cos(a) * R, y: SIZE / 2 + Math.sin(a) * R, icon }]);
    setTimeout(() => setBooms((b) => b.filter((x) => x.id !== id)), 600);
  };

  const finish = () => {
    const s = st.current;
    s.over = true;
    sfx.lose();
    setTimeout(() => onFinish({
      score: s.score, win: s.hits >= 10, headline: s.hits >= 10 ? 'Ace pilot!' : 'Ship down',
      sub: `${s.hits} correct asteroid${s.hits === 1 ? '' : 's'} destroyed.`,
    }), 900);
  };

  const wrongHit = (correctIdx: number) => {
    rec.record(q, false);
    supply.requeue(q.itemId);
    st.current.lives--;
    setLives(st.current.lives);
    setReveal(correctIdx);
    sfx.hurt();
    if (st.current.lives <= 0) { finish(); return; }
    setTimeout(nextQ, 1700);
  };

  const fire = (angle = st.current.aim) => {
    const s = st.current;
    if (!started || s.busy || s.over) return;
    sfx.shoot();
    const target = rocks.filter((r) => r.alive).find((r) => Math.abs(norm(r.a - angle)) < HIT_TOL);
    setLaser({ a: angle, len: target ? R : SIZE, id: ++nid.current });
    setTimeout(() => setLaser(null), 140);
    if (!target) return;
    s.busy = true;
    setRocks((rs) => rs.map((r) => (r.i === target.i ? { ...r, alive: false } : r)));
    const ok = q.correct!.includes(target.i);
    if (ok) {
      boom(target.a, '💥');
      const secs = (performance.now() - s.qStart) / 1000;
      const pts = 100 + Math.max(0, Math.round((QTIME - secs) * 10));
      s.score += pts; s.hits++;
      setScore(s.score);
      rec.record(q, true, 12);
      sfx.boom();
      setTimeout(nextQ, 500);
    } else {
      boom(target.a, '💨');
      wrongHit(q.correct![0]);
    }
  };

  // physics loop: orbiting rocks, keyboard aim, timer
  useEffect(() => {
    if (!started) return;
    let raf = 0, last = performance.now();
    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      const s = st.current;
      if (s.over) return;
      if (!s.busy) setRocks((rs) => rs.map((r) => ({ ...r, a: r.a + s.spin * dt })));
      if (s.keys.has('ArrowLeft') || s.keys.has('a')) { s.aim -= 3 * dt; setAim(s.aim); }
      if (s.keys.has('ArrowRight') || s.keys.has('d')) { s.aim += 3 * dt; setAim(s.aim); }
      if (!s.busy) {
        const left = QTIME - (t - s.qStart) / 1000;
        setTimeLeft(left);
        if (left <= 0) { s.busy = true; wrongHitRef.current(q.correct![0]); }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, q.key]);
  const wrongHitRef = useRef(wrongHit);
  wrongHitRef.current = wrongHit;
  const fireRef = useRef(fire);
  fireRef.current = fire;

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(e.key)) { e.preventDefault(); st.current.keys.add(e.key); }
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') { e.preventDefault(); fireRef.current(); }
    };
    const up = (e: KeyboardEvent) => st.current.keys.delete(e.key);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, []);

  const aimAt = (e: React.MouseEvent) => {
    const r = spaceRef.current!.getBoundingClientRect();
    const a = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2);
    st.current.aim = a;
    setAim(a);
  };

  const highlighted = rocks.filter((r) => r.alive).find((r) => Math.abs(norm(r.a - aim)) < HIT_TOL)?.i ?? null;

  return (
    <div className="game">
      <div className="hud">
        <HudItem label="Score" big>{score.toLocaleString()}</HudItem>
        <HudItem label="Shields"><Hearts n={lives} max={LIVES} /></HudItem>
        <HudItem label="Time">{Math.max(0, timeLeft).toFixed(0)}s</HudItem>
        <div className="hud-spacer" />
        <span className="muted small">Aim with the mouse or ←/→, and fire with click or Space. You can also click an asteroid directly.</span>
      </div>
      <div className="orbit-layout">
        <div ref={spaceRef} className="orbit-space" style={{ width: SIZE, height: SIZE, maxWidth: '100%' }}
          onMouseMove={aimAt} onClick={(e) => { aimAt(e); const r = spaceRef.current!.getBoundingClientRect(); fire(Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2)); }}>
          <div className="stars" style={{ position: 'absolute', inset: 0, opacity: 0.6, backgroundImage: 'radial-gradient(1px 1px at 20% 30%, #fff8, transparent), radial-gradient(1px 1px at 70% 80%, #fff6, transparent), radial-gradient(1.5px 1.5px at 40% 60%, #fff5, transparent)', backgroundSize: '160px 160px' }} />
          <div style={{ position: 'absolute', left: SIZE / 2 - R, top: SIZE / 2 - R, width: R * 2, height: R * 2, borderRadius: '50%', border: '1px dashed #ffffff18' }} />
          <div className="aim-line" style={{ width: SIZE / 2, transform: `rotate(${aim}rad)` }} />
          {laser && <div key={laser.id} className="laser" style={{ width: laser.len, transform: `rotate(${laser.a}rad)` }} />}
          {rocks.filter((r) => r.alive).map((r) => (
            <div key={`${st.current.round}-${r.i}`} className={`asteroid ${highlighted === r.i ? 'target' : ''}`}
              style={{ left: SIZE / 2 + Math.cos(r.a) * R, top: SIZE / 2 + Math.sin(r.a) * R, background: CHOICE_COLORS[r.i], opacity: reveal !== null && reveal !== r.i ? 0.3 : 1 }}>
              {CHOICE_LABELS[r.i]}
            </div>
          ))}
          <div className="ship"><div className="ship-body" style={{ transform: `rotate(${aim + Math.PI / 4}rad)` }}>🚀</div></div>
          <AnimatePresence>
            {booms.map((b) => <motion.div key={b.id} className="boom" style={{ left: b.x, top: b.y }} initial={{ scale: 0.4, opacity: 1 }} animate={{ scale: 2.2, opacity: 0 }} transition={{ duration: 0.5 }}>{b.icon}</motion.div>)}
          </AnimatePresence>
          {!started && <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', overflow: 'hidden' }}><Countdown onDone={() => setStarted(true)} /></div>}
        </div>
        <div className="game-panel">
          {q.cue && <div className="qv-cue">{q.cue}</div>}
          <Rich as="div" className="qv-prompt" text={q.prompt} />
          <div className="qv-timer" style={{ margin: '1rem 0' }}><span style={{ transform: `scaleX(${Math.max(0, timeLeft / QTIME)})` }} /></div>
          <ChoiceLegend choices={q.choices!} highlight={highlighted} reveal={reveal} />
          {reveal !== null && <p style={{ color: 'var(--bad)', fontWeight: 700, marginTop: '.8rem' }}>{timeLeft <= 0 ? '⏰ Out of time.' : 'Wrong asteroid!'} The answer was {CHOICE_LABELS[reveal]}.</p>}
        </div>
      </div>
    </div>
  );
}
