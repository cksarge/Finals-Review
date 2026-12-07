import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ModeProps } from '../../modes/types';
import { makeSupply } from '../../engine/supply';
import type { Question } from '../../engine/question';
import { gradeResponse } from '../../engine/gradeQuestion';
import { Rich } from '../../components/Rich';
import { HudItem, Hearts, Countdown, useFloaters } from '../../components/GameKit';
import { sfx } from '../../engine/sound';
import { toast } from '../../store/toasts';

interface Meteor { id: number; q: Question; x: number; y: number; speed: number }
interface Boom { id: number; x: number; y: number; icon: string }

const BASE: Record<string, number> = { chill: 18, normal: 28, hard: 40 };
const LIVES = 5;
const W = 230;

export default function MeteorDefense({ ctx, items, options, rec, onFinish }: ModeProps) {
  const supply = useMemo(() => makeSupply(items, ctx, { prefer: 'typed', direction: 'definition' }, null), [items, ctx]);
  const fieldRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const meteors = useRef<Meteor[]>([]);
  const [, frame] = useState(0);
  const [started, setStarted] = useState(false);
  const [input, setInput] = useState('');
  const [lives, setLives] = useState(LIVES);
  const [score, setScore] = useState(0);
  const [kills, setKills] = useState(0);
  const [combo, setCombo] = useState(0);
  const [booms, setBooms] = useState<Boom[]>([]);
  const [shake, setShake] = useState(false);
  const floaters = useFloaters();
  const st = useRef({ lives: LIVES, kills: 0, score: 0, lastSpawn: 0, over: false, bestCombo: 0, combo: 0 });
  const nid = useRef(0);

  const level = 1 + Math.floor(kills / 6);
  const base = BASE[options.speed ?? 'normal'] ?? 28;

  const boom = (x: number, y: number, icon: string) => {
    const id = ++nid.current;
    setBooms((b) => [...b, { id, x, y, icon }]);
    setTimeout(() => setBooms((b) => b.filter((z) => z.id !== id)), 600);
  };

  const end = () => {
    if (st.current.over) return;
    st.current.over = true;
    sfx.lose();
    const s = st.current;
    onFinish({
      score: s.score, headline: 'The city has fallen', win: false,
      sub: `You destroyed ${s.kills} meteor${s.kills === 1 ? '' : 's'} and reached level ${1 + Math.floor(s.kills / 6)}.`,
      stats: [{ label: 'Meteors', value: String(s.kills) }, { label: 'Best combo', value: `×${s.bestCombo}` }],
    });
  };

  useEffect(() => {
    if (!started) return;
    let raf = 0;
    let last = performance.now();
    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const field = fieldRef.current;
      if (!field || st.current.over) return;
      const H = field.clientHeight, FW = field.clientWidth;
      const lvl = 1 + Math.floor(st.current.kills / 6);
      const maxOn = Math.min(1 + Math.ceil(lvl / 2), 4);
      const interval = Math.max(1.6, 5 - lvl * 0.45);
      if ((meteors.current.length === 0 || (t - st.current.lastSpawn) / 1000 > interval) && meteors.current.length < maxOn) {
        st.current.lastSpawn = t;
        let x = 10 + Math.random() * Math.max(10, FW - W - 20);
        // avoid overlapping columns
        for (let k = 0; k < 6 && meteors.current.some((m) => Math.abs(m.x - x) < W * 0.8 && m.y < 140); k++) x = 10 + Math.random() * Math.max(10, FW - W - 20);
        meteors.current.push({ id: ++nid.current, q: supply.next(), x, y: -90, speed: base * (1 + (lvl - 1) * 0.12) * (0.85 + Math.random() * 0.3) });
      }
      for (const m of meteors.current) m.y += m.speed * dt;
      const landed = meteors.current.filter((m) => m.y > H - 100);
      if (landed.length) {
        meteors.current = meteors.current.filter((m) => m.y <= H - 100);
        for (const m of landed) {
          rec.record(m.q, false);
          supply.requeue(m.q.itemId);
          boom(m.x + W / 2, H - 40, '💥');
          sfx.boom();
          toast({ icon: '☄️', title: 'Missed one', body: `Answer: ${m.q.answerText.replace(/[*$]/g, '')}`, tone: 'bad' });
          st.current.lives--;
          st.current.combo = 0;
          setCombo(0);
          setLives(st.current.lives);
          setShake(true); setTimeout(() => setShake(false), 400);
        }
        if (st.current.lives <= 0) { end(); return; }
      }
      frame((f) => f + 1);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    inputRef.current?.focus();
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started]);

  const fire = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || st.current.over) return;
    // lowest (most dangerous) matching meteor first
    const hit = [...meteors.current].sort((a, b) => b.y - a.y).find((m) => gradeResponse(m.q, input).correct);
    if (hit) {
      meteors.current = meteors.current.filter((m) => m.id !== hit.id);
      st.current.combo++;
      st.current.bestCombo = Math.max(st.current.bestCombo, st.current.combo);
      const H = fieldRef.current?.clientHeight ?? 500;
      const heightBonus = Math.round(Math.max(0, 1 - hit.y / H) * 50);
      const pts = (100 + heightBonus) * Math.min(5, 1 + Math.floor(st.current.combo / 3));
      st.current.score += pts;
      st.current.kills++;
      setScore(st.current.score);
      setKills(st.current.kills);
      setCombo(st.current.combo);
      rec.record(hit.q, true, 12);
      boom(hit.x + W / 2, hit.y + 30, '✨');
      floaters.add(hit.x + W / 2 - 30, hit.y, `+${pts}`);
      sfx.hit();
      if (st.current.kills % 6 === 0) { sfx.levelUp(); toast({ icon: '⬆️', title: `Level ${1 + st.current.kills / 6}`, body: 'Meteors are getting faster!', tone: 'info' }); }
      setInput('');
    } else {
      sfx.wrong();
      setShake(true); setTimeout(() => setShake(false), 400);
      st.current.combo = 0;
      setCombo(0);
    }
  };

  return (
    <div className="game">
      <div className="hud">
        <HudItem label="Score" big>{score.toLocaleString()}</HudItem>
        <HudItem label="Level">{level}</HudItem>
        <HudItem label="City"><Hearts n={lives} max={LIVES} /></HudItem>
        {combo >= 3 && <HudItem label="Combo"><span className="combo">×{Math.min(5, 1 + Math.floor(combo / 3))}</span></HudItem>}
        <div className="hud-spacer" />
        <span className="muted small">Type an answer and press Enter. It hits whichever meteor it matches.</span>
      </div>
      <div ref={fieldRef} className={`meteor-field ${shake ? 'shake' : ''}`}>
        <div className="stars" />
        {meteors.current.map((m) => (
          <div key={m.id} className="meteor" style={{ left: m.x, top: m.y, width: W }}>
            {m.q.cue && <div style={{ fontSize: '.65rem', opacity: .8, textTransform: 'uppercase', letterSpacing: '.08em' }}>{m.q.cue}</div>}
            <Rich text={m.q.prompt} />
          </div>
        ))}
        <AnimatePresence>
          {booms.map((b) => (
            <motion.div key={b.id} className="boom" style={{ left: b.x, top: b.y }} initial={{ scale: 0.3, opacity: 1 }} animate={{ scale: 2, opacity: 0 }} transition={{ duration: 0.55 }}>{b.icon}</motion.div>
          ))}
        </AnimatePresence>
        {floaters.node}
        <div className="city">{Array.from({ length: LIVES }, (_, i) => <span key={i} style={{ opacity: i < lives ? 1 : 0.15 }}>{['🏠', '🏢', '🏫', '🏥', '🏛️'][i]}</span>)}</div>
        {!started && <Countdown onDone={() => setStarted(true)} />}
      </div>
      <form className="meteor-input" onSubmit={fire}>
        <input ref={inputRef} className={`input ${shake ? 'bad' : ''}`} value={input} onChange={(e) => setInput(e.target.value)}
          placeholder="Type an answer and hit Enter…" autoComplete="off" spellCheck={false} disabled={!started} />
        <button className="btn btn-primary" type="submit">Fire 🔫</button>
      </form>
    </div>
  );
}
