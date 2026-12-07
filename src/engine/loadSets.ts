import { validateSet, type QuestionSet } from './schema';

/**
 * Auto-discovers every JSON file in src/sets. Dropping a new file in that
 * folder is all it takes to add a class.
 */
const modules = import.meta.glob('../sets/*.json', { eager: true, import: 'default' });

export const bundledSets: QuestionSet[] = [];
export const bundledErrors: { file: string; messages: string[] }[] = [];

for (const [file, raw] of Object.entries(modules)) {
  const { set, issues } = validateSet(raw);
  if (set) bundledSets.push(set);
  else bundledErrors.push({ file, messages: issues.filter((i) => i.level === 'error').map((i) => `${i.path}: ${i.message}`) });
}
bundledSets.sort((a, b) => a.title.localeCompare(b.title));
if (bundledErrors.length) console.error('[sets] invalid sets skipped:', bundledErrors);
