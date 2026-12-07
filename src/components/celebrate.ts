import confetti from 'canvas-confetti';
import { useSettings } from '../store/settings';

export function celebrate(power: 'small' | 'big' = 'small', origin?: { x: number; y: number }) {
  const s = useSettings.getState();
  if (!s.confetti || s.reducedMotion) return;
  const colors = ['#7c5cff', '#22d3ee', '#facc15', '#f472b6', '#34d399'];
  if (power === 'small') {
    confetti({ particleCount: 40, spread: 60, startVelocity: 30, origin: origin ?? { x: 0.5, y: 0.6 }, colors, scalar: 0.8 });
  } else {
    confetti({ particleCount: 120, spread: 100, origin: { x: 0.5, y: 0.5 }, colors });
    setTimeout(() => confetti({ particleCount: 60, angle: 60, spread: 70, origin: { x: 0, y: 0.7 }, colors }), 200);
    setTimeout(() => confetti({ particleCount: 60, angle: 120, spread: 70, origin: { x: 1, y: 0.7 }, colors }), 350);
  }
}
