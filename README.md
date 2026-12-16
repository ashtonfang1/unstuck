# Unstuck

**The algebra coach that finds the step, not just the answer.**

[Live app](https://unstuck-mdrm14.freebuff.site) · [Watch the 1440p demo](https://youtu.be/8DCYzw4JAH8) · [Release](https://github.com/ashtonfang1/unstuck/releases/tag/v1.0.0) · [Evaluation notes](docs/evaluation.md) · [MIT License](LICENSE)

![Unstuck Workbench: a wrong algebra step diagnosed by the coach](https://unstuck-mdrm14.freebuff.site/screenshots/workbench-diagnosis.jpg)

Unstuck is a browser-only Socratic algebra coach. A student types one line of an algebra solution. Unstuck checks the reasoning in that line with exact rational arithmetic. When a step slips, it names the misconception, shows what changed, asks one question, and offers a three-level hint ladder that never hands over the next line. When the student repairs the step, that repair counts as evidence of learning.

Built for [ConstructEd 2026](https://constructed-2026.devpost.com) (LeapOn), an online education hackathon. No backend, no accounts, no API keys. Progress stays in the browser.

## Why Unstuck

A student who gets an algebra problem wrong usually sees one of two things: "incorrect", or the full worked solution. Neither shows which idea broke, and the second one removes the thinking that learning needs.

- 28% of U.S. 8th graders were at or above NAEP Proficient in mathematics in 2024, and nearly 40% scored below NAEP Basic.[^naep]
- In VanLehn's review of 54 comparisons, step-based tutoring systems reached an average gain of 0.76 SD, close to human tutoring near 0.79 SD.[^vanlehn] A later meta-analysis of 50 controlled evaluations found intelligent tutoring systems substantially more effective than large-group instruction.[^kulik]
- Unstuck copies that ingredient: feedback at each step, aimed at the reasoning instead of the score.

## What it does

The fastest way to see it: open the [live app](https://unstuck-mdrm14.freebuff.site), pick problem 4 ("A negative factor": `-2(x - 3) + 4x = 14`) from the Problem bank, and type `-2x - 3 + 4x = 14`. The coach answers **"A factor skipped a term"**, explains which product is missing, and asks what `-2` times each term inside `(x - 3)` is. Type `-2x + 6 + 4x = 14` and the repair is recorded.

### Workbench: one line at a time

- A notebook that only accepts the **next** line. Accepted steps move into the notebook with a plain-language note ("Expanded the parentheses.", "Combined like terms.", "Applied the same operation to both sides.").
- **Exact math.** A recursive-descent parser turns each line into a linear polynomial with exact fractions. Two lines are equivalent only when their solution sets match. `x = 5`, `5 = x`, and `x = 15/3` all count. Decimals, fractions, unicode minus, and implicit multiplication like `2(x + 3)` or `3x` are accepted.
- **Misconception diagnosis.** Invalid steps are compared with buggy-rule candidates generated from the line above. Named codes: `distribute_partial`, `distribute_sign`, `combine_unlike`, `combine_like_error`, `combine_dropped`, `move_term_sign`, `one_side_only`, `wrong_inverse`, `forgot_divide`, plus the general fallback `not_equivalent`.
- **Socratic coach.** What changed, one targeted question, then three optional hints: a nudge, a clue, and a worked micro-example with different numbers. The coach never types the next line for the current problem.
- **Repair evidence.** A wrong step lowers the mastery estimate for its concept. The next valid step or solved problem after a slip is recorded as a **repair**, not just as another correct answer.
- **Problem bank** with 8 equations from warm-up to challenge, a smart pick, restart, and an on-screen math keypad in addition to the keyboard (Enter to check).
- Clear messages for syntax slips and for out-of-scope input such as `x^2 + 4 = 19`. No guessing.

### Mastery map: what is actually learned

![Unstuck Mastery map showing Bayesian mastery estimates and the next best problem](https://unstuck-mdrm14.freebuff.site/screenshots/mastery.jpg)

- Six skills: inverse operations, like terms, distributing, two-step equations, variables on both sides, and fractions in equations.
- **Bayesian Knowledge Tracing** (Corbett and Anderson, 1994) updates each skill after every observation. Parameters are per skill: prior 0.12 to 0.25, learn 0.09 to 0.10, guess 0.16 to 0.22, slip 0.06 to 0.08. They are tuned so that a wrong step lowers the estimate and a correct step raises it.
- A prerequisite concept map, per-skill cards with a one-tap "Practice this" path, and next-problem selection that favors problems whose skills are weak (with a small penalty for difficulty and a nudge toward unsolved problems).
- A clearly labeled simulated demo learner ("Maya", five practice sessions) for instant exploration. "My progress" shows the visitor's own saved work.

### Classroom view: the pattern behind the scores

![Unstuck Classroom view with top misconceptions and a practice set](https://unstuck-mdrm14.freebuff.site/screenshots/classroom.jpg)

- Every diagnosis carries a concept tag. Roll the codes up and a teacher sees which idea is tripping the class, not just who missed question seven.
- A simulated sample class of 28 students is generated in the browser with a fixed seed: 123 logged misconception incidents, 62% repaired after feedback, 56% average mastery.
- Click a top misconception to filter the roster to the students who hit it. Rows show mastery, top misconception, slips, repairs, and a status label.
- A misconception-by-concept heatmap, and a "practice set for this class" built from the top codes with one-click copy for a lesson plan. Each problem can be opened straight in the Workbench.

### Evidence: the work behind the work

![Unstuck Evidence page with the evaluation table and limitations](https://unstuck-mdrm14.freebuff.site/screenshots/evidence.jpg)

- The in-app Evidence page shows the evaluation table, per-class precision, recall and F1, the research that shaped the design, and a plain list of what is missing.
- Details and caveats are in [docs/evaluation.md](docs/evaluation.md).

## Evaluation at a glance

`npm run eval` runs 118 hand-written, single-step attempts through the same checker the browser uses:

| Metric | Result |
| --- | --- |
| Curated attempts | 118 |
| Outcome classes | 13 (accepted, solved, repeated line, 9 named misconceptions, 1 fallback) |
| Exact match | 118 / 118 (100%) |
| Macro F1 | 1.000 |
| Unit tests (`npm test`) | 20 / 20 pass |

**What this is:** a regression check and a coverage check of the misconception rules across all 8 problem-bank equations. Every mismatch fails the script and is listed in the output.

**What this is not:** a blind benchmark or a measure of learning gains. The cases were written by the same author as the rules, so a perfect score means the engine behaves as designed. Real student work is messier. No students were studied, and the BKT mastery numbers are a model, not a grade. See [docs/evaluation.md](docs/evaluation.md) for the method and limitations.

## Quick start

Requires Node 22 or newer.

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # 20 engine tests (node --test)
npm run eval     # 118 labeled attempts; rewrites src/data/eval-results.json
npm run build    # production build in dist/
```

Routes are hash-based: `#/workbench`, `#/mastery`, `#/classroom`, `#/evidence`.

## How it works

```
typed line
   |
   v
parser.js       tokenizer + recursive descent -> linear polynomial with exact fractions
   |
   v
checker.js      same solution set as the line above?  -- no -->  diagnose.js
   | yes                                                            |
   v                                                                v
note + notebook                                    named misconception + whatChanged + question + 3 hints
   |                                                                |
   +-----------------------> learner.js <---------------------------+
                             record slip, hint, repair, or solve
                                        |
                                        v
                           bkt.js   6 Bayesian mastery estimates
                                        |
                          +-------------+-------------+
                          v                           v
                    pickNextProblem           Mastery map / Classroom
```

- **Engine (`src/engine/`)**: pure ESM, no DOM. `rational.js` (exact fractions), `parser.js`, `checker.js`, `diagnose.js`, `curriculum.js` (concepts, problems, micro-lessons), `bkt.js`, `learner.js` (pure state updates plus `localStorage` helpers), `demo.js` and `classroom.js` (seeded simulations).
- **UI (`src/components/`)**: React 19 with Vite, plain JavaScript, hand-written CSS, bundled Fontsource fonts (Fraunces, Manrope, Newsreader). A small error boundary keeps one view from blanking the app.
- **State**: `localStorage` key `unstuck.learner.v1`. The app sets no cookies, sends no learner data, and makes no network requests of its own. The hosting platform adds a page-view analytics beacon, as most hosts do. The demo learner and the sample class are kept separate and labeled as simulated everywhere.
- **Hosting**: static `dist/` plus a two-line Worker (`site/worker.js`) that serves assets through `env.ASSETS.fetch`. See [docs/deployment.md](docs/deployment.md).

### Project layout

```
src/engine/        math, diagnosis, BKT, learner state, demo data
src/components/    Workbench, Mastery, Classroom, Evidence, CoachPanel, ErrorBoundary
src/data/          eval-results.json (generated by npm run eval)
src/styles/        hand-written CSS
eval/cases.json    118 labeled attempts with expected outcomes
scripts/eval.js    evaluation harness
tests/             engine and data-integrity tests (node --test)
site/              static Worker used for deployment
docs/              evaluation notes and deployment notes
public/            favicon and README screenshot images served by the live app
```

## Built for ConstructEd 2026

ConstructEd 2026 (LeapOn) asks teams to "build beyond the right answer to construct a new educational future". Suggested tracks are not scored separately; the project spans **Understand and Diagnose** (step-level misconception detection) and **Support and Empower** (Socratic hints, mastery tracking, and a teacher view).

| Judging weight | How Unstuck addresses it |
| --- | --- |
| Clarity and significance of the educational problem (30%) | A specific, cited problem (answer-only feedback), a narrow domain, and a live demo that works in under a minute with no login. |
| Creativity and originality (25%) | Exact symbolic checking combined with buggy-rule diagnosis over the previous line, then a question and hint ladder instead of the next step. |
| Quality of solution or prototype (25%) | Complete end-to-end app: 8 problems, 6 skills, adaptive selection, repair tracking, teacher rollup, error handling, keyboard and mobile support, tests, and a public MIT-licensed repo. |
| Depth of evaluation and planning (20%) | A labeled 118-case evaluation with per-class metrics, an in-app Evidence page, explicit limitations, and a roadmap grounded in cited research. |

- Built new during the submission window (December 2026).
- Attendance check: ConstructEd is fully asynchronous, so no live ceremony or pitch is required.
- The demo classroom and demo learner are simulated and labeled. No real student data is used.

## Limitations and what is next

- **Linear equations in one variable only.** Quadratics and variables in denominators get a clear out-of-scope message.
- **Unusual wrong steps get a general explanation.** When no buggy-rule candidate matches, the coach describes what changed and asks the student to check it.
- **The evaluation set is curated.** It shows rule coverage, not accuracy on natural student work.
- **BKT parameters are hand-set.** They are chosen for sensible behavior, not fitted to data.
- **The class dashboard is simulated.** Real adoption needs a privacy-preserving way to collect learner work.

Next: a classroom pilot with pre/post measures, a corpus of real student attempts with independent labeling, more misconception rules and problem types, teacher-authored problem sets, and accessible input options such as handwriting or photo entry.

## References

[^naep]: U.S. Department of Education, Institute of Education Sciences, National Center for Education Statistics. (2025). *2024 National Assessment of Educational Progress (NAEP) mathematics assessment*. https://www.nationsreportcard.gov/

[^vanlehn]: VanLehn, K. (2011). The relative effectiveness of human tutoring, intelligent tutoring systems, and other tutoring systems. *Educational Psychologist, 46*(4), 197-221. https://doi.org/10.1080/00461520.2011.611369

[^kulik]: Kulik, J. A., & Fletcher, J. D. (2016). Effectiveness of intelligent tutoring systems: A meta-analytic review. *Review of Educational Research, 86*(1), 42-78. https://doi.org/10.3102/0034654315581420

BKT: Corbett, A. T., & Anderson, J. R. (1994). Knowledge tracing: Modeling the acquisition of procedural knowledge. *User Modeling and User-Adapted Interaction, 4*(4), 253-278. https://doi.org/10.1007/BF01099821

## License

MIT. See [LICENSE](LICENSE).
