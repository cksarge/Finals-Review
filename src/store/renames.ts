/** Old set id → new set id. Saved progress and class picks are moved over on load. */
export const SET_RENAMES: Record<string, string> = {
  'spanish-1-midterm': 'spanish-1',
};

export const renameId = (id: string) => SET_RENAMES[id] ?? id;

/** Rename keys shaped `<setId>:<rest>` (stats, stars) or `<mode>:<setId>` (high scores). */
export function renameKeys<T>(o: Record<string, T> | undefined): Record<string, T> {
  return Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [k.split(':').map(renameId).join(':'), v]));
}
