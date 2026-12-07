import { levelInfo, type ProgressState } from '../store/progress';

export interface Badge { id: string; icon: string; name: string; desc: string; check: (p: ProgressState) => boolean }

export const BADGES: Badge[] = [
  { id: 'first-steps', icon: '👣', name: 'First Steps', desc: 'Finish your first session', check: (p) => p.history.length >= 1 },
  { id: 'century', icon: '💯', name: 'Century', desc: 'Answer 100 questions correctly', check: (p) => p.totalCorrect >= 100 },
  { id: 'grinder', icon: '⚙️', name: 'Grinder', desc: 'Answer 1,000 questions', check: (p) => p.totalAnswered >= 1000 },
  { id: 'streak-3', icon: '🔥', name: 'On Fire', desc: 'Study 3 days in a row', check: (p) => p.streak.count >= 3 },
  { id: 'streak-7', icon: '☄️', name: 'Unstoppable', desc: 'Study 7 days in a row', check: (p) => p.streak.count >= 7 },
  { id: 'mastery-25', icon: '🧠', name: 'Big Brain', desc: 'Master 25 items', check: (p) => Object.values(p.stats).filter((s) => s.box >= 5).length >= 25 },
  { id: 'mastery-100', icon: '🏛️', name: 'Scholar', desc: 'Master 100 items', check: (p) => Object.values(p.stats).filter((s) => s.box >= 5).length >= 100 },
  { id: 'arcade-5', icon: '🕹️', name: 'Arcade Regular', desc: 'Try 5 different games', check: (p) => GAME_IDS.filter((g) => p.modePlays[g]).length >= 5 },
  { id: 'arcade-all', icon: '👑', name: 'Arcade Royalty', desc: 'Play every game', check: (p) => GAME_IDS.every((g) => p.modePlays[g]) },
  { id: 'perfect', icon: '✨', name: 'Flawless', desc: 'Score 100% on a quiz or test of 10+', check: (p) => p.history.some((h) => (h.mode === 'quiz' || h.mode === 'test') && h.total >= 10 && h.correct === h.total) },
  { id: 'night-owl', icon: '🦉', name: 'Night Owl', desc: 'Study after midnight', check: (p) => p.history.some((h) => { const hr = new Date(h.at).getHours(); return hr >= 0 && hr < 4; }) },
  { id: 'level-10', icon: '🚀', name: 'Liftoff', desc: 'Reach level 10', check: (p) => levelInfo(p.xp).level >= 10 },
];

export const GAME_IDS = ['match', 'meteor', 'board', 'boss', 'speed', 'tower', 'snake', 'orbit', 'sequence', 'racer'];
