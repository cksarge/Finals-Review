import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useAnimation } from 'framer-motion';
import type { ModeProps } from '../../modes/types';
import { makeSupply } from '../../engine/supply';
import type { Question } from '../../engine/question';
import { QuestionView } from '../../components/QuestionView';
import { Rich } from '../../components/Rich';
import { HudItem, useFloaters } from '../../components/GameKit';
import { sfx } from '../../engine/sound';
import { celebrate } from '../../components/celebrate';

const BOSSES = [
  { name: 'Procrastination Slug', title: '"Just five more minutes…"', sprite: '🐌', hp: 300, atk: 18, color: '#22c55e' },
  { name: 'The Cram Golem', title: 'Built from all-nighters', sprite: '🗿', hp: 450, atk: 22, color: '#a8a29e' },
  { name: 'Deadline Dragon', title: 'Breathes due dates', sprite: '🐉', hp: 600, atk: 26, color: '#ef4444' },
  { name: 'The Final Exam', title: 'It has been waiting for you', sprite: '👹', hp: 800, atk: 32, color: '#a855f7' },
];
const PLAYER_HP = 100;

export default function BossBattle({ ctx, items, options, rec, onFinish }: ModeProps) {
  const diff = options.diff ?? 'normal';
  const hpScale = diff === 'easy' ? 0.7 : diff === 'hard' ? 1.15 : 1;
  const timeLimit = diff === 'hard' ? 25 : diff === 'easy' ? 30 : 20;
  const supply = useMemo(() => makeSupply(items, ctx, diff === 'hard' ? { prefer: 'typed', direction: 'definition' } : { prefer: 'native', direction: 'mixed' }), [items, ctx, diff]);

  const [bossIdx, setBossIdx] = useState(0);
  const boss = BOSSES[bossIdx];
  const maxHp = Math.round(boss.hp * hpScale);
  const [bossHp, setBossHp] = useState(maxHp);
  const [hp, setHp] = useState(PLAYER_HP);
  const [q, setQ] = useState<Question>(() => supply.next());
  const [combo, setCombo] = useState(0);
  const [phase, setPhase] = useState<'intro' | 'fight' | 'answered' | 'timeout' | 'defeated'>('intro');
  const [timeLeft, setTimeLeft] = useState(timeLimit);
  const [hurt, setHurt] = useState(false);
  const qStart = useRef(performance.now());
  const totals = useRef({ dmg: 0, crits: 0, bestCombo: 0 });
  const bossAnim = useAnimation();
  const floaters = useFloaters();

  // question timer
  useEffect(() => {
    if (phase !== 'fight') return;
    qStart.current = performance.now();
    setTimeLeft(timeLimit);
    const t = setInterval(() => {
      const left = timeLimit - (performance.now() - qStart.current) / 1000;
      setTimeLeft(left);
      if (left <= 0) { clearInterval(t); onWrong(true); }
    }, 100);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, q.key]);

  const onWrong = (timeout = false) => {
    rec.record(q, false);
    supply.requeue(q.itemId);
    setCombo(0);
    const dmg = boss.atk + Math.floor(Math.random() * 6);
    setHp((h) => Math.max(0, h - dmg));
    setHurt(true); setTimeout(() => setHurt(false), 450);
    sfx.hurt();
    void bossAnim.start({ x: [0, -40, 0], scale: [1, 1.15, 1], transition: { duration: 0.35 } });
    floaters.add(60, 300, `−${dmg} HP`, '#f43f5e');
    setPhase(timeout ? 'timeout' : 'answered');
  };

  const onRight = () => {
    const secs = (performance.now() - qStart.current) / 1000;
    const crit = secs < 4;
    const nc = combo + 1;
    const mult = 1 + 0.25 * Math.min(nc - 1, 8);
    const dmg = Math.round(50 * mult * (crit ? 2 : 1) * (q.difficulty >= 3 ? 1.3 : 1));
    totals.current.dmg += dmg;
    if (crit) totals.current.crits++;
    totals.current.bestCombo = Math.max(totals.current.bestCombo, nc);
    setCombo(nc);
    rec.record(q, true, 10 + (crit ? 5 : 0));
    sfx.hit();
    if (nc >= 3) sfx.combo(nc);
    void bossAnim.start({ x: [0, 14, -10, 6, 0], filter: ['brightness(1)', 'brightness(3)', 'brightness(1)'], transition: { duration: 0.4 } });
    floaters.add(140 + Math.random() * 80, 120, `${crit ? 'CRIT! ' : ''}−${dmg}`, crit ? '#facc15' : '#fff');
    const nhp = Math.max(0, bossHp - dmg);
    setBossHp(nhp);
    setPhase(nhp <= 0 ? 'defeated' : 'answered');
    if (nhp <= 0) { celebrate('small', { x: 0.3, y: 0.4 }); sfx.win(); void bossAnim.start({ scale: [1, 1.3, 0], rotate: [0, 20, -180], opacity: [1, 1, 0], transition: { duration: 0.9 } }); }
  };

  const finish = (won: boolean) => {
    const bossesBeaten = bossIdx + (won ? 1 : 0);
    onFinish({
      score: totals.current.dmg + bossesBeaten * 500,
      win: won,
      headline: won ? 'All bosses defeated!' : `Defeated by ${boss.name}`,
      sub: `${bossesBeaten} of ${BOSSES.length} bosses beaten · ${totals.current.dmg} total damage`,
      stats: [{ label: 'Crits', value: String(totals.current.crits) }, { label: 'Best combo', value: String(totals.current.bestCombo) }],
    });
  };

  const next = () => {
    if (hp <= 0) return finish(false);
    if (phase === 'defeated') {
      if (bossIdx + 1 >= BOSSES.length) return finish(true);
      const nb = bossIdx + 1;
      setBossIdx(nb);
      setBossHp(Math.round(BOSSES[nb].hp * hpScale));
      setHp((h) => Math.min(PLAYER_HP, h + 30));
      void bossAnim.start({ scale: 1, rotate: 0, opacity: 1, x: 0, transition: { duration: 0 } });
      setQ(supply.next());
      setPhase('intro');
      return;
    }
    setQ(supply.next());
    setPhase('fight');
  };

  return (
    <div className={`game ${hurt ? 'shake' : ''}`}>
      <div className="hud">
        <HudItem label="Boss">{bossIdx + 1}/{BOSSES.length}</HudItem>
        <HudItem label="Damage">{totals.current.dmg.toLocaleString()}</HudItem>
        {combo >= 2 && <HudItem label="Combo"><span className="combo">×{(1 + 0.25 * Math.min(combo - 1, 8)).toFixed(2)}</span></HudItem>}
        <div className="hud-spacer" />
        <span className="muted small">Answer in under 4s to crit ⚡</span>
      </div>
      <div className="arena">
        <div className="boss-stage" style={{ ['--boss' as string]: boss.color }}>
          {floaters.node}
          <div className="boss-name">{boss.name}</div>
          <div className="boss-title">{boss.title}</div>
          <motion.div className="boss-sprite" animate={bossAnim}>
            <motion.span style={{ display: 'inline-block' }} animate={{ y: [0, -10, 0] }} transition={{ repeat: Infinity, duration: 2.4, ease: 'easeInOut' }}>{boss.sprite}</motion.span>
          </motion.div>
          <div className="hpbar"><span style={{ width: `${(bossHp / maxHp) * 100}%` }} /></div>
          <div className="hp-label">{bossHp} / {maxHp}</div>
          <div style={{ width: '100%', marginTop: '1.4rem' }}>
            <div className="hp-label" style={{ textAlign: 'left' }}>🧑‍🎓 You</div>
            <div className="hpbar hp-you"><span style={{ width: `${(hp / PLAYER_HP) * 100}%` }} /></div>
            <div className="hp-label">{hp} / {PLAYER_HP}</div>
          </div>
        </div>
        <div className="study-card">
          {phase === 'intro' ? (
            <div className="center" style={{ padding: '2rem 0' }}>
              <div style={{ fontSize: '4rem' }}>{boss.sprite}</div>
              <h2>{boss.name} appears!</h2>
              <p className="muted">{boss.title}{bossIdx > 0 && ' · You recovered 30 HP.'}</p>
              <button className="btn btn-primary btn-lg" autoFocus onClick={() => setPhase('fight')}>Fight! ⚔️</button>
            </div>
          ) : phase === 'timeout' ? (
            <div className="qv">
              <Rich as="div" className="qv-prompt" text={q.kind === 'cloze' ? q.answerText : q.prompt} />
              <div className="feedback bad">
                <strong style={{ color: 'var(--bad)' }}>⏰ Too slow! The boss strikes.</strong>
                <div className="feedback-answer">Answer: <Rich text={q.answerText} /></div>
                {q.explanation && <Rich as="div" className="feedback-expl" text={q.explanation} />}
                <button className="btn btn-primary feedback-continue" autoFocus onClick={next}>{hp <= 0 ? 'See results' : 'Continue'}</button>
              </div>
            </div>
          ) : (
            <QuestionView key={q.key} q={q} timer={phase === 'fight' ? timeLeft / timeLimit : undefined}
              onSubmit={(g) => (g.correct ? onRight() : onWrong())}
              onContinue={next} />
          )}
          {phase === 'defeated' && <p className="center" style={{ font: '800 1.3rem var(--display)', color: 'var(--good)', marginTop: '1rem' }}>💀 {boss.name} defeated!</p>}
          {hp <= 0 && phase !== 'intro' && <p className="center" style={{ font: '800 1.3rem var(--display)', color: 'var(--bad)', marginTop: '1rem' }}>You've been knocked out!</p>}
        </div>
      </div>
    </div>
  );
}
