import { lazy } from 'react';
import type { ModeDef } from './types';
import { canChoice, canType, asPair } from '../engine/question';

const any = () => true;

const directionOpt = {
  key: 'direction', label: 'Show me', default: 'definition',
  choices: [
    { value: 'definition', label: 'Definition → term' },
    { value: 'term', label: 'Term → definition' },
    { value: 'mixed', label: 'Mixed' },
  ],
};

export const MODES: ModeDef[] = [
  // ───── Study ─────
  {
    id: 'flashcards', name: 'Flashcards', kind: 'study', icon: '🃏', hue: ['#6366f1', '#8b5cf6'],
    tagline: 'Flip, sort, repeat', description: 'Flip through cards and sort them into "know it" and "still learning". Space flips, arrows move.',
    eligible: any, minItems: 1, counts: null,
    options: [
      { key: 'front', label: 'Front side', default: 'term', choices: [{ value: 'term', label: 'Term / question' }, { value: 'definition', label: 'Definition / answer' }] },
      { key: 'order', label: 'Order', default: 'shuffle', choices: [{ value: 'shuffle', label: 'Shuffled' }, { value: 'weak', label: 'Weakest first' }, { value: 'set', label: 'As written' }] },
      { key: 'starred', label: 'Cards', default: 'all', choices: [{ value: 'all', label: 'All cards' }, { value: 'starred', label: 'Starred only' }] },
    ],
    component: lazy(() => import('../pages/study/Flashcards')),
  },
  {
    id: 'learn', name: 'Learn', kind: 'study', icon: '🌱', hue: ['#10b981', '#14b8a6'],
    tagline: 'Adaptive mastery path', description: 'Starts with multiple choice, then makes you type the answers. Misses come back until you have them down.',
    eligible: any, minItems: 2, counts: [10, 20, 40, 0], defaultCount: 20, weakFirst: true,
    options: [directionOpt],
    component: lazy(() => import('../pages/study/Learn')),
  },
  {
    id: 'quiz', name: 'Quiz', kind: 'study', icon: '❓', hue: ['#0ea5e9', '#6366f1'],
    tagline: 'Every question type', description: 'Mixed question types with instant feedback and explanations.',
    eligible: any, minItems: 2, counts: [10, 20, 30, 0], defaultCount: 10,
    options: [
      { key: 'style', label: 'Answer style', default: 'native', choices: [{ value: 'native', label: 'As written' }, { value: 'choice', label: 'Multiple choice' }, { value: 'typed', label: 'Typed (harder)' }] },
      directionOpt,
    ],
    component: lazy(() => import('../pages/study/Quiz')),
  },
  {
    id: 'test', name: 'Practice Test', kind: 'study', icon: '📝', hue: ['#f59e0b', '#ef4444'],
    tagline: 'Exam conditions', description: 'Timed, no feedback until you submit. Graded at the end, with a full review.',
    eligible: any, minItems: 3, counts: [10, 20, 40, 0], defaultCount: 20,
    options: [
      { key: 'time', label: 'Time limit', default: '0', choices: [{ value: '0', label: 'None' }, { value: '10', label: '10 min' }, { value: '20', label: '20 min' }, { value: '45', label: '45 min' }] },
      { key: 'style', label: 'Answer style', default: 'native', choices: [{ value: 'native', label: 'As written' }, { value: 'choice', label: 'Multiple choice' }, { value: 'typed', label: 'Typed' }] },
    ],
    component: lazy(() => import('../pages/study/Test')),
  },
  {
    id: 'weak', name: 'Weak Spots', kind: 'study', icon: '🎯', hue: ['#ec4899', '#f43f5e'],
    tagline: 'Drill what you miss', description: 'Pulls the items you know least and drills them until they stick.',
    eligible: any, minItems: 1, counts: [10, 20], defaultCount: 10, weakFirst: true,
    component: lazy(() => import('../pages/study/Quiz')),
  },
  // ───── Games ─────
  {
    id: 'match', name: 'Match Grid', kind: 'game', icon: '🧩', hue: ['#8b5cf6', '#d946ef'],
    tagline: 'Pair them up, fast', description: 'Match terms to definitions against the clock. Or flip hidden tiles in Memory mode.',
    eligible: (it) => asPair(it) !== null, minItems: 3, counts: [6, 8, 10], defaultCount: 6,
    options: [{ key: 'variant', label: 'Mode', default: 'match', choices: [{ value: 'match', label: 'Match (all visible)' }, { value: 'memory', label: 'Memory (face down)' }] }],
    needsMsg: 'Needs 3+ term, short-answer, or numeric items.',
    component: lazy(() => import('../pages/games/MatchGrid')),
  },
  {
    id: 'meteor', name: 'Meteor Defense', kind: 'game', icon: '☄️', hue: ['#f97316', '#dc2626'],
    tagline: 'Type to destroy', description: 'Questions fall toward your city. Type the answer to blow them up before they land.',
    eligible: canType, minItems: 4, counts: null,
    options: [{ key: 'speed', label: 'Speed', default: 'normal', choices: [{ value: 'chill', label: 'Chill' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Frantic' }] }],
    needsMsg: 'Needs 4+ items with short typed answers.',
    component: lazy(() => import('../pages/games/MeteorDefense')),
  },
  {
    id: 'board', name: 'Category Board', kind: 'game', icon: '🏆', hue: ['#2563eb', '#1e40af'],
    tagline: 'Pick a category, wager points', description: 'A game-show board: units are categories and harder questions are worth more. Play solo or pass-and-play with friends.',
    eligible: canChoice, minItems: 6, counts: null,
    options: [{ key: 'players', label: 'Players', default: '1', choices: ['1', '2', '3', '4'].map((v) => ({ value: v, label: v })) }],
    component: lazy(() => import('../pages/games/CategoryBoard')),
  },
  {
    id: 'boss', name: 'Boss Battle', kind: 'game', icon: '🐉', hue: ['#7c3aed', '#be123c'],
    tagline: 'Answer to attack', description: 'Right answers hit the boss, and fast answers crit. Wrong answers let it hit back. Defeat all four bosses.',
    eligible: (it) => it.type !== 'order', minItems: 4, counts: null,
    options: [{ key: 'diff', label: 'Difficulty', default: 'normal', choices: [{ value: 'easy', label: 'Easy' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Hard (typed)' }] }],
    component: lazy(() => import('../pages/games/BossBattle')),
  },
  {
    id: 'speed', name: 'Speed Run', kind: 'game', icon: '⚡', hue: ['#eab308', '#f97316'],
    tagline: '60 seconds. Go.', description: 'Answer as many as you can in 60 seconds. Streaks build a multiplier, and misses cost 3 seconds.',
    eligible: canChoice, minItems: 4, counts: null,
    options: [{ key: 'secs', label: 'Duration', default: '60', choices: [{ value: '30', label: '30s' }, { value: '60', label: '60s' }, { value: '120', label: '2 min' }] }],
    component: lazy(() => import('../pages/games/SpeedRun')),
  },
  {
    id: 'tower', name: 'Tower Climb', kind: 'game', icon: '🏗️', hue: ['#06b6d4', '#3b82f6'],
    tagline: 'Stack it sky-high', description: 'Each right answer stacks a block. Wrong answers make it wobble, and three wobbles bring it down.',
    eligible: (it) => it.type !== 'order', minItems: 4, counts: null,
    component: lazy(() => import('../pages/games/TowerClimb')),
  },
  {
    id: 'snake', name: 'Answer Snake', kind: 'game', icon: '🐍', hue: ['#22c55e', '#15803d'],
    tagline: 'Eat the right answer', description: 'Steer the snake into the tile with the right answer. Wrong tiles cost a life.',
    eligible: canChoice, minItems: 4, counts: null,
    options: [{ key: 'speed', label: 'Speed', default: 'normal', choices: [{ value: 'chill', label: 'Chill' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Fast' }] }],
    component: lazy(() => import('../pages/games/AnswerSnake')),
  },
  {
    id: 'orbit', name: 'Orbit Shooter', kind: 'game', icon: '🚀', hue: ['#4f46e5', '#0f172a'],
    tagline: 'Aim. Fire. Learn.', description: 'Answer asteroids orbit your ship. Rotate, then fire at the right one before the timer runs out.',
    eligible: canChoice, minItems: 4, counts: null,
    component: lazy(() => import('../pages/games/OrbitShooter')),
  },
  {
    id: 'sequence', name: 'Sequence Sort', kind: 'game', icon: '🔢', hue: ['#a855f7', '#6366f1'],
    tagline: 'Put it in order', description: 'Drag steps, events, or stages into the right order. Perfect for timelines and processes.',
    eligible: (it) => it.type === 'order', minItems: 1, counts: null,
    needsMsg: 'Needs at least one "order" item.',
    component: lazy(() => import('../pages/games/SequenceSort')),
  },
  {
    id: 'racer', name: 'Gap Racer', kind: 'game', icon: '🏎️', hue: ['#ef4444', '#f59e0b'],
    tagline: 'Fill blanks, go faster', description: 'Race a rival car. Each blank you fill boosts you forward, so type fast and type right.',
    eligible: (it) => canType(it), minItems: 4, counts: null,
    options: [{ key: 'rival', label: 'Rival', default: 'normal', choices: [{ value: 'easy', label: 'Sunday driver' }, { value: 'normal', label: 'Racer' }, { value: 'hard', label: 'Champion' }] }],
    component: lazy(() => import('../pages/games/GapRacer')),
  },
];

export const modeById = (id: string) => MODES.find((m) => m.id === id);
