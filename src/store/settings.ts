import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { QuestionSet } from '../engine/schema';

export interface SettingsState {
  theme: 'dark' | 'light';
  sound: boolean;
  volume: number;
  reducedMotion: boolean;
  confetti: boolean;
  playerNames: string[];
  importedSets: QuestionSet[];
  set: (p: Partial<Omit<SettingsState, 'set' | 'addSet' | 'removeSet'>>) => void;
  addSet: (s: QuestionSet) => void;
  removeSet: (id: string) => void;
}

const prefersReduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'dark',
      sound: true,
      volume: 0.5,
      reducedMotion: !!prefersReduced,
      confetti: true,
      playerNames: ['Player 1', 'Player 2'],
      importedSets: [],
      set: (p) => set(p),
      addSet: (s) => set((st) => ({ importedSets: [...st.importedSets.filter((x) => x.id !== s.id), s] })),
      removeSet: (id) => set((st) => ({ importedSets: st.importedSets.filter((x) => x.id !== id) })),
    }),
    { name: 'frg-settings', version: 1 },
  ),
);
