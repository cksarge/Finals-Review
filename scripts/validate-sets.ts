/**
 * Validates every question set in src/sets. Runs automatically before `npm run build`.
 *   npm run validate-sets            # all sets
 *   npm run validate-sets -- file.json  # specific files
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, basename } from 'node:path';
import { validateSet } from '../src/engine/schema.ts';

const dir = join(import.meta.dirname, '..', 'src', 'sets');
const args = process.argv.slice(2);
const files = args.length ? args : readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => join(dir, f));

const red = (s: string) => `\x1b[31m${s}\x1b[0m`;
const yellow = (s: string) => `\x1b[33m${s}\x1b[0m`;
const green = (s: string) => `\x1b[32m${s}\x1b[0m`;

let failed = 0;
const ids = new Map<string, string>();
for (const f of files) {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(f, 'utf8'));
  } catch (e) {
    console.log(red(`✗ ${basename(f)}: invalid JSON — ${(e as Error).message}`));
    failed++;
    continue;
  }
  const { set, issues } = validateSet(raw);
  const errors = issues.filter((i) => i.level === 'error');
  const warnings = issues.filter((i) => i.level === 'warning');
  if (set) {
    if (ids.has(set.id)) { console.log(red(`✗ ${basename(f)}: set id "${set.id}" also used by ${ids.get(set.id)}`)); failed++; continue; }
    ids.set(set.id, basename(f));
    const types = new Map<string, number>();
    for (const it of set.items) types.set(it.type, (types.get(it.type) ?? 0) + 1);
    console.log(green(`✓ ${basename(f)}`) + ` — "${set.title}": ${set.items.length} items, ${set.units.length} units (${[...types].map(([t, n]) => `${n} ${t}`).join(', ')})`);
  } else {
    console.log(red(`✗ ${basename(f)}`));
    failed++;
  }
  for (const e of errors) console.log(red(`    error   ${e.path}: ${e.message}`));
  for (const w of warnings) console.log(yellow(`    warning ${w.path}: ${w.message}`));
}
if (failed) {
  console.log(red(`\n${failed} set(s) failed validation.`));
  process.exit(1);
}
