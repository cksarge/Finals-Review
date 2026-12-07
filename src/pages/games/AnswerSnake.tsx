import { useEffect, useMemo, useRef, useState } from 'react';
import type { ModeProps } from '../../modes/types';
import { makeSupply } from '../../engine/supply';
import type { Question } from '../../engine/question';
import { Rich } from '../../components/Rich';
import { HudItem, Hearts, Countdown, ChoiceLegend, CHOICE_COLORS, CHOICE_LABELS } from '../../components/GameKit';
import { sfx } from '../../engine/sound';

const COLS = 20, ROWS = 15, CELL = 28;
const SPEED: Record<string, number> = { chill: 170, normal: 125, hard: 90 };
type P = { x: number; y: number };
const DIRS: Record<string, P> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

export default function AnswerSnake({ ctx, items, options, rec, onFinish }: ModeProps) {
  const supply = useMemo(() => makeSupply(items, ctx, { prefer: 'choice', direction: 'definition', nChoices: 4 }, null), [items, ctx]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [q, setQ] = useState<Question>(() => supply.next());
  const [started, setStarted] = useState(false);
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [reveal, setReveal] = useState<number | null>(null);
  const g = useRef({
    snake: [{ x: 5, y: 7 }, { x: 4, y: 7 }, { x: 3, y: 7 }] as P[],
    dir: DIRS.right, queued: [] as P[], grow: 0, tiles: [] as (P & { i: number })[],
    paused: true, over: false, lives: 3, score: 0, eaten: 0, q: null as Question | null,
  });
  const tickMs = SPEED[options.speed ?? 'normal'] ?? 125;

  const placeTiles = (question: Question) => {
    const s = g.current;
    const tiles: (P & { i: number })[] = [];
    const head = s.snake[0];
    const taken = (p: P) => s.snake.some((b) => b.x === p.x && b.y === p.y) || tiles.some((t) => Math.abs(t.x - p.x) + Math.abs(t.y - p.y) < 3);
    for (let i = 0; i < question.choices!.length; i++) {
      let p: P;
      let n = 0;
      do { p = { x: 1 + Math.floor(Math.random() * (COLS - 2)), y: 1 + Math.floor(Math.random() * (ROWS - 2)) }; n++; }
      while ((taken(p) || Math.abs(p.x - head.x) + Math.abs(p.y - head.y) < 4) && n < 200);
      tiles.push({ ...p, i });
    }
    s.tiles = tiles;
    s.q = question;
  };

  const newQuestion = () => {
    const nq = supply.next();
    setQ(nq);
    placeTiles(nq);
  };

  useEffect(() => { placeTiles(q); draw(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const draw = () => {
    const c = canvas.current?.getContext('2d');
    if (!c) return;
    const s = g.current;
    c.fillStyle = '#0c1410';
    c.fillRect(0, 0, COLS * CELL, ROWS * CELL);
    c.fillStyle = '#ffffff08';
    for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) if ((x + y) % 2) c.fillRect(x * CELL, y * CELL, CELL, CELL);
    // tiles
    for (const t of s.tiles) {
      const isReveal = reveal === t.i;
      c.fillStyle = CHOICE_COLORS[t.i];
      c.globalAlpha = reveal !== null && !isReveal ? 0.3 : 1;
      c.beginPath();
      c.roundRect(t.x * CELL + 2, t.y * CELL + 2, CELL - 4, CELL - 4, 7);
      c.fill();
      c.fillStyle = '#fff';
      c.font = `800 ${CELL * 0.55}px "JetBrains Mono", monospace`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(CHOICE_LABELS[t.i], t.x * CELL + CELL / 2, t.y * CELL + CELL / 2 + 1);
      c.globalAlpha = 1;
    }
    // snake
    s.snake.forEach((b, i) => {
      const k = 1 - i / (s.snake.length + 4);
      c.fillStyle = `hsl(${140 - i * 2}, 70%, ${35 + k * 25}%)`;
      c.beginPath();
      c.roundRect(b.x * CELL + 1.5, b.y * CELL + 1.5, CELL - 3, CELL - 3, i === 0 ? 9 : 6);
      c.fill();
    });
    const h = s.snake[0];
    c.fillStyle = '#fff';
    const ex = s.dir.x, ey = s.dir.y;
    for (const side of [-1, 1]) {
      const cx = h.x * CELL + CELL / 2 + ex * 5 + (ey !== 0 ? side * 6 : 0);
      const cy = h.y * CELL + CELL / 2 + ey * 5 + (ex !== 0 ? side * 6 : 0);
      c.beginPath(); c.arc(cx, cy, 3.5, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#000'; c.beginPath(); c.arc(cx + ex * 1.2, cy + ey * 1.2, 1.7, 0, Math.PI * 2); c.fill(); c.fillStyle = '#fff';
    }
  };

  useEffect(draw);

  const loseLife = () => {
    const s = g.current;
    s.lives--;
    setLives(s.lives);
    sfx.hurt();
    if (s.lives <= 0) {
      s.over = true;
      sfx.lose();
      setTimeout(() => onFinish({
        score: s.score, win: s.eaten >= 10,
        headline: s.eaten >= 10 ? 'Well fed!' : 'Game over',
        sub: `Your snake ate ${s.eaten} correct answer${s.eaten === 1 ? '' : 's'} and grew to length ${s.snake.length}.`,
        stats: [{ label: 'Length', value: String(s.snake.length) }],
      }), 900);
    }
  };

  useEffect(() => {
    if (!started) return;
    g.current.paused = false;
    const t = setInterval(() => {
      const s = g.current;
      if (s.paused || s.over) return;
      const nd = s.queued.shift();
      if (nd && !(nd.x === -s.dir.x && nd.y === -s.dir.y)) s.dir = nd;
      const head = { x: s.snake[0].x + s.dir.x, y: s.snake[0].y + s.dir.y };
      // walls wrap around (friendlier), self-collision costs a life
      head.x = (head.x + COLS) % COLS;
      head.y = (head.y + ROWS) % ROWS;
      if (s.snake.slice(0, -1).some((b) => b.x === head.x && b.y === head.y)) {
        loseLife();
        s.snake = s.snake.slice(0, 3);
        s.paused = true;
        setTimeout(() => { s.paused = false; }, 800);
        draw();
        return;
      }
      s.snake.unshift(head);
      const tile = s.tiles.find((tl) => tl.x === head.x && tl.y === head.y);
      if (tile && s.q) {
        const ok = s.q.correct!.includes(tile.i);
        rec.record(s.q, ok, 12);
        if (ok) {
          s.grow += 2;
          s.eaten++;
          s.score += 100 + s.snake.length * 5;
          setScore(s.score);
          sfx.correct();
          newQuestion();
        } else {
          supply.requeue(s.q.itemId);
          loseLife();
          s.paused = true;
          s.tiles = s.tiles.filter((x) => x !== tile);
          setReveal(s.q.correct![0]);
          setTimeout(() => {
            setReveal(null);
            if (!s.over) { newQuestion(); s.paused = false; }
          }, 1600);
        }
      }
      if (s.grow > 0) s.grow--; else s.snake.pop();
      draw();
    }, tickMs);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started]);

  const steer = (d: keyof typeof DIRS) => {
    const s = g.current;
    const last = s.queued[s.queued.length - 1] ?? s.dir;
    const nd = DIRS[d];
    if (nd.x === -last.x && nd.y === -last.y) return;
    if (nd.x === last.x && nd.y === last.y) return;
    if (s.queued.length < 3) s.queued.push(nd);
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const m: Record<string, keyof typeof DIRS> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
      if (m[e.key]) { e.preventDefault(); steer(m[e.key]); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  // swipe support
  const touch = useRef<P | null>(null);

  return (
    <div className="game">
      <div className="hud">
        <HudItem label="Score" big>{score.toLocaleString()}</HudItem>
        <HudItem label="Lives"><Hearts n={lives} max={3} /></HudItem>
        <div className="hud-spacer" />
        <span className="muted small">Arrow keys / WASD / swipe. The walls wrap around.</span>
      </div>
      <div className="snake-layout">
        <div style={{ position: 'relative' }}>
          <canvas ref={canvas} className="snake-canvas" width={COLS * CELL} height={ROWS * CELL}
            onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
            onTouchEnd={(e) => {
              if (!touch.current) return;
              const dx = e.changedTouches[0].clientX - touch.current.x, dy = e.changedTouches[0].clientY - touch.current.y;
              if (Math.max(Math.abs(dx), Math.abs(dy)) > 20) steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
            }} />
          {!started && <Countdown onDone={() => setStarted(true)} />}
          <div className="dpad mobile-only">
            <span /><button onClick={() => steer('up')}>▲</button><span />
            <button onClick={() => steer('left')}>◀</button><span /><button onClick={() => steer('right')}>▶</button>
            <span /><button onClick={() => steer('down')}>▼</button><span />
          </div>
        </div>
        <div className="game-panel">
          {q.cue && <div className="qv-cue">{q.cue}</div>}
          <Rich as="div" className="qv-prompt" text={q.prompt} />
          <div style={{ height: '1rem' }} />
          <ChoiceLegend choices={q.choices!} reveal={reveal} />
          {reveal !== null && <p style={{ color: 'var(--bad)', fontWeight: 700, marginTop: '.8rem' }}>Wrong tile! The answer was {CHOICE_LABELS[reveal]}.</p>}
        </div>
      </div>
    </div>
  );
}
