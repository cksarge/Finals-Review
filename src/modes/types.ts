import type { Item, QuestionSet } from '../engine/schema';
import type { AdaptCtx } from '../engine/question';
import type { Recorder } from '../engine/useRecorder';

export interface ModeResult {
  /** Main number for high scores. */
  score: number;
  /** How to display the score, e.g. "1:23" or "4,500 pts". */
  scoreLabel?: string;
  headline: string;
  sub?: string;
  win?: boolean;
  higherIsBetter?: boolean;
  /** Don't track a high score (study modes). */
  noHighScore?: boolean;
  stats?: { label: string; value: string }[];
}

export interface ModeProps {
  set: QuestionSet;
  ctx: AdaptCtx;
  items: Item[];
  options: Record<string, string>;
  rec: Recorder;
  onFinish: (r: ModeResult) => void;
}

export interface ModeOption {
  key: string;
  label: string;
  choices: { value: string; label: string }[];
  default: string;
}

export interface ModeDef {
  id: string;
  name: string;
  kind: 'study' | 'game';
  icon: string;
  tagline: string;
  description: string;
  /** Gradient for the card. */
  hue: [string, string];
  eligible: (it: Item) => boolean;
  minItems: number;
  /** null = use every eligible item. */
  counts: number[] | null;
  defaultCount?: number;
  weakFirst?: boolean;
  options?: ModeOption[];
  needsMsg?: string;
  component: React.LazyExoticComponent<React.ComponentType<ModeProps>>;
}
