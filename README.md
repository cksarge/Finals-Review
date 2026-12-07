# Final Review Arcade

A study site for finals: flashcards, an adaptive Learn mode, quizzes, practice tests, and 10 review games, all driven by simple JSON question sets. Progress, XP, streaks and badges are saved in your browser.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # engine unit tests
npm run build      # validates sets, type-checks, builds to dist/
```

## Add a class

Drop a JSON file into `src/sets/` (format in [SETS.md](SETS.md)). It shows up in the **Class library** for everyone; each visitor adds the classes they take on first visit (or later from the Classes tab), and that choice is stored in their own browser.
You can also paste a set on the **Import** page to try it without rebuilding (stored in that browser only).

## Deploy to GitHub Pages

1. Push this folder to a GitHub repo (branch `main`).
2. Repo **Settings → Pages → Source: GitHub Actions**.
3. Every push to `main` runs `.github/workflows/deploy.yml`, which tests, builds and publishes.

Hash routing (`/#/set/...`) and a relative `base` mean it works at any Pages URL without extra config.

## Layout

- `src/engine/`: schema + validation, grading (typo/accent/numeric tolerance), the adapter that turns any item into the question shape a mode needs, spaced-repetition mastery
- `src/modes/registry.ts`: every study mode and game, with its setup options and which items it can use
- `src/pages/study/`, `src/pages/games/`: one file per mode
- `src/components/QuestionView.tsx`: the universal question renderer (choice, multi, T/F, typed, numeric, order, cloze)
