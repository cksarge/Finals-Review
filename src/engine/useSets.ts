import { useMemo } from 'react';
import { bundledSets } from './loadSets';
import { useSettings } from '../store/settings';
import type { QuestionSet } from './schema';

export function useSets(): (QuestionSet & { imported?: boolean })[] {
  const imported = useSettings((s) => s.importedSets);
  return useMemo(() => {
    const ids = new Set(bundledSets.map((s) => s.id));
    return [...bundledSets, ...imported.filter((s) => !ids.has(s.id)).map((s) => ({ ...s, imported: true }))];
  }, [imported]);
}

export function useSet(id: string | undefined) {
  const sets = useSets();
  return sets.find((s) => s.id === id);
}

/** The classes this user added to their library (all classes until they choose). */
export function useMyClasses() {
  const sets = useSets();
  const mine = useSettings((s) => s.myClasses);
  const picked = useSettings((s) => s.pickedClasses);
  return useMemo(() => {
    if (!picked || mine === null) return { chosen: false, sets: [] as typeof sets };
    const order = new Map(mine.map((id, i) => [id, i]));
    return { chosen: true, sets: sets.filter((s) => order.has(s.id)).sort((a, b) => order.get(a.id)! - order.get(b.id)!) };
  }, [sets, mine, picked]);
}
