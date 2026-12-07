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
