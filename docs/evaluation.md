# Evaluation notes

This document explains what Unstuck measures, how the evaluation works, what the numbers mean, and what they do not mean.

## Claim under test

Unstuck claims two things:

1. For a wrong single step in a one-variable linear equation, the engine can classify the step as an accepted move, a solved line, a repeated line, or one of ten named reasoning outcomes, and it can describe the reasoning that broke.
2. Those labels are stable enough to drive a learner model (mastery estimates, repairs, next-problem choice) and a classroom rollup.

Claim 1 is tested by the offline harness below. Claim 2 is tested only for internal consistency (unit tests). No claim is made about learning gains, and no students were studied.

## Dataset

`eval/cases.json` contains **118 hand-written cases**. Each case is one attempted step:

```json
{ "id": "tsw-move-sign", "problemId": "two-step-warmup", "prev": null, "input": "3x = 23", "expected": "move_term_sign" }
```

- `problemId` is one of the 8 equations in the problem bank.
- `prev` is the previous line in the solution, or `null` when the attempt starts from the printed equation.
- `input` is the line the student types.
- `expected` is the expected outcome: `valid`, `solved`, `noop`, or a misconception code from `src/engine/diagnose.js`.

The cases were written by the author alongside the engine's rules. They include alternative valid moves (swapping sides, dividing first, fraction forms, applying a move to both sides), solved lines in several forms (`x = 5`, `5 = x`, `x = 15/3`), repeated lines, and several variations of each named misconception on different problems. Cases are curated to probe rules, not sampled from real student work.

| Outcome class | Meaning | Cases |
| --- | --- | ---: |
| `valid` | Accepted equivalent step | 20 |
| `solved` | Correct `x` isolated | 15 |
| `move_term_sign` | A term moved without flipping its sign | 14 |
| `one_side_only` | Operation applied to one side only | 12 |
| `wrong_inverse` | Wrong inverse operation | 12 |
| `distribute_partial` | A factor multiplied only some terms | 12 |
| `not_equivalent` | General fallback: line is not equivalent | 9 |
| `forgot_divide` | Coefficient left in place | 5 |
| `distribute_sign` | Sign inside parentheses mishandled | 5 |
| `combine_unlike` | Unlike terms combined | 4 |
| `combine_like_error` | Like terms combined with an arithmetic slip | 4 |
| `noop` | Same line submitted again | 3 |
| `combine_dropped` | A term disappeared | 3 |
| **Total** | | **118** |

## Harness

`scripts/eval.js` imports `checkStep` from `src/engine/checker.js`, the same code the browser runs. It validates every case, runs each one, and computes accuracy, per-class precision, recall and F1, a confusion matrix, and the list of mismatches. It writes `src/data/eval-results.json`, which the in-app Evidence page displays.

```bash
npm run eval
```

- Any mismatch is printed and makes the command exit non-zero.
- The run is deterministic: there is no model sampling and no network access.
- The unit test `evaluation dataset is complete and stored results match it` fails if `eval-results.json` is stale relative to `cases.json`.

## Results (latest harness run)

| Metric | Value |
| --- | --- |
| Cases | 118 |
| Correct | 118 |
| Accuracy | 100.0% |
| Classes | 13 |
| Macro F1 | 1.000 |
| Mismatches | 0 |

Every class has precision 1.00, recall 1.00, and F1 1.00. The confusion matrix is the identity: each expected class maps to itself for all of its cases.

## Unit tests

`npm test` runs 20 tests with the Node test runner (`tests/engine.test.js`):

- exact rational arithmetic, `prettify`, unicode minus and implicit multiplication parsing
- all 8 curriculum problems solve to their stated answers
- equivalence and solved detection use exact solution sets
- linear-only scope errors and friendly syntax messages
- `checkStep` statuses for valid, solved, syntax, out-of-scope, and invalid steps
- every diagnosis code, message content that references the real factor and inner expression, and wrong final answers
- BKT direction and bounds, adaptive selection, and learner state transitions (slips, hints, repairs, solves, sessions, storage fallback)
- demo learner profile, classroom roster determinism and internal consistency
- evaluation dataset integrity and freshness of stored results

## Learner model

Mastery uses four-parameter Bayesian Knowledge Tracing (Corbett and Anderson, 1994) per skill: prior `pL0`, learn `pT`, guess `pG`, slip `pS`.

After an observation, with `p` the prior probability of mastery:

- Correct: `posterior = p(1 - pS) / (p(1 - pS) + (1 - p)pG)`
- Incorrect: `posterior = p pS / (p pS + (1 - p)(1 - pG))`
- Learning transition: `next = posterior + (1 - posterior) pT`

| Skill | pL0 | pT | pG | pS |
| --- | ---: | ---: | ---: | ---: |
| inverse-ops | 0.25 | 0.10 | 0.22 | 0.06 |
| like-terms | 0.20 | 0.10 | 0.20 | 0.08 |
| distribution | 0.18 | 0.10 | 0.18 | 0.08 |
| two-step | 0.20 | 0.10 | 0.20 | 0.06 |
| variables-both-sides | 0.12 | 0.09 | 0.18 | 0.06 |
| fractions | 0.12 | 0.09 | 0.16 | 0.06 |

Finding the update rule: parameters were chosen so that, at any mastery level, an incorrect observation lowers the estimate and a correct observation raises it. They were not fitted to data.

How UI events map to observations:

- Invalid step (except `noop`): one incorrect observation for the diagnosed concept, increment the misconception count, and set `pendingRepair`.
- Valid step after a pending slip: increment the repair count for that misconception and clear `pendingRepair`. This does not change `pKnown` by itself.
- Solved problem: one correct observation for each concept tagged on the problem, and a pending repair is counted if present.
- `noop`: ignored. Hints: counted per concept, no direct change to `pKnown`.

Next-problem selection scores each problem by the average unmet mastery `(1 - pKnown)` across its concepts, plus `0.12` if the learner has not solved it before or `-0.2` if they have, minus `0.1` for each difficulty level above 1.

## What the numbers do and do not mean

**They do.** They show that for the 118 documented cases, the parser, equivalence checker, buggy-rule matcher, and fallback return the intended outcome, and that changes to the engine do not silently break covered behavior.

**They do not.** They do not estimate accuracy on unseen student work. The cases and the rules share an author, so rule-shaped cases can be labeled more cleanly than real attempts. The set is small, covers 8 equations, and excludes handwriting, ambiguous notation, multi-step jumps, and most unconventional errors. A perfect score here is a starting point for a regression suite, not evidence of classroom impact. Mastery values are model outputs, not grades, and the demo learner and the 28-student sample class are simulated.

## Next evaluation steps

1. Collect real anonymized student attempts and have teachers label the reasoning independently.
2. Report accuracy and calibration (confidence vs. correctness) on that corpus, including the `not_equivalent` fallback rate.
3. Run a small pilot with pre and post measures, comparing Unstuck's hint ladder with answer-only feedback.
4. Fit BKT parameters and check whether the mastery estimate predicts the next problem's outcome.

## References

- Corbett, A. T., & Anderson, J. R. (1994). Knowledge tracing: Modeling the acquisition of procedural knowledge. *User Modeling and User-Adapted Interaction, 4*(4), 253-278. https://doi.org/10.1007/BF01099821
- Kulik, J. A., & Fletcher, J. D. (2016). Effectiveness of intelligent tutoring systems: A meta-analytic review. *Review of Educational Research, 86*(1), 42-78. https://doi.org/10.3102/0034654315581420
- U.S. Department of Education, Institute of Education Sciences, National Center for Education Statistics. (2025). *2024 National Assessment of Educational Progress (NAEP) mathematics assessment*. https://www.nationsreportcard.gov/
- VanLehn, K. (2011). The relative effectiveness of human tutoring, intelligent tutoring systems, and other tutoring systems. *Educational Psychologist, 46*(4), 197-221. https://doi.org/10.1080/00461520.2011.611369
