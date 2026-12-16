# Unstuck - agent notes

## Project overview
Unstuck is a browser-only Socratic algebra coach. A student types one line of an algebra solution.
Unstuck checks the reasoning step, not just the answer. If the step is wrong, it names the
misconception, shows what changed, and asks a question instead of giving the answer.

Built for **ConstructEd 2026** (LeapOn), an online education hackathon (Dec 8–28, 2026).

## Working rule
- Work on one project at a time. Finish Unstuck before starting another project.
- ALWAYS have 2 improve prompts. After you finish, tell yourself: "Make everything better." and run a broad pass over the whole project (features, edge cases, UX on desktop and mobile, copy, accessibility, performance, security, tests, docs, live app, video, and submission text). When that pass is finished, tell yourself: "Make everything better." again and run a second broad pass over everything, not only what the first pass touched. Fix every gap worth fixing, re-check it, and repeat until a pass finds nothing worth fixing.
- Always aim for the highest quality. Download agent tools, skills, packages, or CLIs when they give a better result, and read the docs first.
- For demo videos, use the best video and motion-graphics tools available (Remotion, OBS, FFmpeg MCP, and the repo's `docs/VIDEO_STACK.md`). Always upload to YouTube as Unlisted (never Public or Private) with "No, it's not made for kids". For best quality, prefer native 1440p or 4K, clean and normalize audio, and upload the master built by `npm run video:youtube`.
- All repositories must be public, on GitHub and GitLab. Always make sure the demo video goes on GitHub too: link it in the GitHub README and attach the video file to a GitHub Release. Verify that both the repository and the video link open without a login.

## Repo layout
- `src/engine/` - pure, framework-free logic shared by the browser and Node tests.
  - `rational.js` - exact fraction arithmetic.
  - `parser.js` - tokenizer, recursive-descent parser, linear polynomial conversion.
  - `checker.js` - step validation, equivalence, and solved detection.
  - `diagnose.js` - buggy-rule candidate generation and misconception diagnosis.
  - `curriculum.js` - concepts, problems, micro-lessons.
  - `bkt.js` - Bayesian Knowledge Tracing and adaptive problem selection.
  - `learner.js` - learner state updates (pure), serialization helpers.
  - `classroom.js` - deterministic demo classroom generator.
  - `demo.js` - deterministic demo learner.
- `src/components/` - React views: Workbench, Mastery, Classroom, Evidence, CoachPanel, ErrorBoundary. The keypad lives inside Workbench.
- `src/data/eval-results.json` - metrics written by `npm run eval`.
- `src/styles/` - hand-written CSS (no CSS framework).
- `tests/` - Node test runner suites for the engine.
- `scripts/eval.js` - runs the labeled synthetic test set and writes results.
- `eval/cases.json` - labeled synthetic attempts used by the evaluation.
- `docs/` - evaluation notes and deployment notes.

## Tech stack
- React 19 + Vite, plain JavaScript (ESM). No backend, no accounts, no API keys. App code makes no network requests.
- BKT and the diagnosis engine run in the browser. State lives in `localStorage`.
- Fonts are bundled with `@fontsource`: Fraunces (display), Manrope (UI), Newsreader (math).
- Hosting: Freebuff Sites (static assets served by a Worker `env.ASSETS.fetch`).

## Commands
- `npm install` - install dependencies.
- `npm run dev` - dev server on `http://localhost:3000`.
- `npm run build` - production build into `dist/`.
- `npm test` - engine unit tests.
- `npm run eval` - evaluation harness; writes `src/data/eval-results.json`.

## Code style
- Engine code is pure ESM, no DOM access, small named exports, JSDoc on public functions.
- Composite fractions everywhere in the engine. Never compare floats for math correctness.
- UI copy is plain, calm, and specific. Never shame a learner. No "wrong" as a verdict; use
  "not yet" language and point at the reasoning.
- No em dash in public copy. Prefer short sentences.

## Testing instructions
- `npm test` covers parsing, equivalence, solved detection, every diagnosis code, BKT updates,
  adaptive selection, and learner state transitions.
- `npm run eval` must report the latest numbers in `src/data/eval-results.json`.
- Browser smoke test: `npm run build` must pass; `npm run dev` must serve the app on port 3000.

## Security & privacy
- App code sets no cookies, sends no learner data, and makes no external requests. The hosting platform adds its own page-view analytics beacon. Progress stays in this browser.
- Never put API keys, tokens, or personal data in the repo or in demo seed data.

## Domain constraints
- Supported domain: linear equations in one variable with rational coefficients.
- The coach must never reveal the full next line before a repair attempt. Hints are prompts and examples, never the next line.
- Demo classroom data and the demo learner are simulated and must stay clearly labeled.
- Only cite real sources. The NAEP statistic and VanLehn/Kulik & Fletcher effect sizes are in
  `docs/evaluation.md`.

## Pull request / commit rules
- Keep commits scoped. Run `npm test` and `npm run build` before committing.
- Update `src/data/eval-results.json` whenever the engine or eval cases change.
