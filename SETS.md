# Question set format

Each class is **one JSON file** in `src/sets/`. Every class appears in the site's **Class library**, and each visitor picks the ones they take (saved in their browser). Files are found automatically, so you never touch code to add a class.
Run `npm run validate-sets` after editing (it also runs before every build).

```jsonc
{
  "id": "apush-final",              // lowercase-with-dashes, unique
  "title": "APUSH Final",
  "subject": "U.S. History",
  "color": "#ef4444",               // optional accent color
  "icon": "🦅",                      // optional emoji
  "description": "Units 1–9",       // optional
  "examDate": "2026-12-16",         // optional → countdown on the home page
  "teacher": "Mr. Smith",           // optional → tells apart the same course with different teachers
  "units": [{ "id": "u1", "title": "Unit 1: Colonization" }],
  "items": [ /* see below */ ]
}
```

## Item types

Every item has `id` (unique in the set), `unit` (a unit id), and `type`. Optional on every item:
`hint`, `explanation` (shown after answering), `difficulty` (1–3; Category Board puts harder items on higher values), `tags`, `image` (path under `public/`).

| type | fields | notes |
|---|---|---|
| `term` | `term`, `definition`, `accept?` | Vocab. Powers flashcards, matching, and is auto-converted into multiple choice (distractors from other terms) or typed recall. `accept` = extra spellings for typed answers. |
| `mcq` | `prompt`, `choices[]`, `answer` (index) | Put the right answer anywhere; choices are shuffled. |
| `multi` | `prompt`, `choices[]`, `answers[]` (indexes) | "Select all that apply". |
| `tf` | `prompt`, `answer` (bool) | |
| `short` | `prompt`, `accept[]`, `lenient?`, `strictAccents?` | Typed answer. Case/punctuation/accents ignored and small typos forgiven by default. `strictAccents: true` requires accents (language classes). `lenient: false` disables typo forgiveness. |
| `numeric` | `prompt`, `answer`, `tolerance?`, `unitLabel?` | Accepts `1/3`, `6.02e23`, `6.02x10^23`, `1,000`. Default tolerance = 1% of the answer. |
| `order` | `prompt`, `sequence[]` (correct order) | Timelines, processes, steps. Powers Sequence Sort. |
| `cloze` | `text` with `{{blanks}}` | `{{answer|alt1|alt2}}` for alternates. |

## Text formatting

Any text field supports:
- LaTeX: `$x^2$` inline, `$$\int_0^1 x\,dx$$` display (escape backslashes in JSON: `"$\\frac{1}{2}$"`)
- `**bold**`, `*italic*`, `` `code` ``, line breaks with `\n`

## Which games use what

- **Every mode** can use `term`, `mcq`, `tf`, `short`, `numeric`, `cloze`.
- `multi` → study modes, Boss Battle, Tower Climb.
- `order` → study modes, Sequence Sort.
- Match Grid → `term`, `short`, `numeric`, short `mcq`.
- Meteor Defense / Gap Racer → items with short typed answers.

## Friends' classes

Give each person's version of a class its own file and a unique `id`, e.g. `spanish-1-garcia` vs `spanish-1-lopez`, and set `teacher` so they're easy to tell apart in the library.

## Checklist for converting a study guide (PDF → set)

1. One unit per study-guide section/chapter.
2. Vocabulary lists → `term` items. Keep definitions under ~120 characters so they fit on game tiles.
3. Facts with one clear answer → `short` (add alternate phrasings to `accept`).
4. Calculations → `numeric` with a sensible `tolerance` and an `explanation` showing the work.
5. Timelines and processes → `order` (4–6 steps).
6. Key sentences → `cloze`.
7. Conceptual questions → `mcq` with plausible distractors and an `explanation`.
8. Aim for 15+ items per unit and a mix of types.
9. `npm run validate-sets`, then spot-check in Flashcards and Quiz.
