import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { renameId } from './renames';
import type { QuestionSet } from '../engine/schema';

export interface SettingsState {
  theme: 'dark' | 'light';
  sound: boolean;
  volume: number;
  reducedMotion: boolean;
  confetti: boolean;
  playerNames: string[];
  importedSets: QuestionSet[];
  /** The classes this user picked from the library. null = hasn't picked yet. */
  myClasses: string[] | null;
  /** True once the user finished the first-visit class picker. */
  pickedClasses: boolean;
  set: (p: Partial<Omit<SettingsState, 'set' | 'addSet' | 'removeSet' | 'toggleClass'>>) => void;
  addSet: (s: QuestionSet) => void;
  removeSet: (id: string) => void;
  toggleClass: (id: string, on?: boolean) => void;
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
      myClasses: null,
      pickedClasses: false,
      set: (p) => set(p),
      addSet: (s) => set((st) => ({
        importedSets: [...st.importedSets.filter((x) => x.id !== s.id), s],
        myClasses: [...(st.myClasses ?? []).filter((x) => x !== s.id), s.id],
      })),
      removeSet: (id) => set((st) => ({
        importedSets: st.importedSets.filter((x) => x.id !== id),
        myClasses: st.myClasses?.filter((x) => x !== id) ?? null,
      })),
      toggleClass: (id, on) => set((st) => {
        const cur = st.myClasses ?? [];
        const has = cur.includes(id);
        const want = on ?? !has;
        if (want === has) return { myClasses: cur };
        return { myClasses: want ? [...cur, id] : cur.filter((x) => x !== id) };
      }),
    }),
    {
      name: 'frg-settings', version: 2,
      migrate: (s) => {
        const st = s as SettingsState;
        return { ...st, myClasses: st.myClasses ? [...new Set(st.myClasses.map(renameId))] : null };
      },
    },
  ),
);
