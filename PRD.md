# Product Requirements Document - Unstuck

## What Is This?
Unstuck is a Socratic algebra coach for one-variable linear equations. Students type each line
of their work. Unstuck verifies the step with exact symbolic math. When a step is invalid, it
pinpoints the common misconception behind the slip and asks a targeted question instead of
handing over the answer. Each interaction updates a Bayesian learner model, and a teacher view
turns the same diagnosis codes into a class-level misconception heatmap.

## Target User
- **Primary:** algebra students (roughly ages 12–17) who can follow a worked example but lose
  track of *where* their own solution went wrong.
- **Secondary:** teachers and tutors who see scores but not the pattern of thinking behind them.
- **Context:** ConstructEd 2026, an education hackathon about "true understanding rather than
  accuracy and perfect scores."

## Core Problem
Only 28% of U.S. 8th graders scored at or above NAEP Proficient in math in 2024, and nearly 40%
scored below NAEP Basic (NCB / NAEP, 2025). A student who gets an algebra problem wrong usually
sees one of two unhelpful responses: "incorrect" (no diagnosis) or the full worked solution
(no thinking left to do). Neither tells the student which idea broke, nor gives them a chance to
repair it.

## Core Flow
```
INPUT:   the next line of a student's algebra work
PROCESS: parse -> exact rational polynomial -> compare solution sets ->
         if invalid, match against buggy-rule candidates -> name the misconception
OUTPUT:  a valid step, or a specific observation + Socratic question + hint ladder;
         mastery estimate updated via Bayesian Knowledge Tracing
```

## Core Features (MVP)
1. **Workbench:** given problem, step-by-step notebook, math keypad. Each entered step is checked
   against the previous line. Valid lines move into the notebook with a short transformation note.
2. **Misconception diagnosis:** 8+ misconception codes (partial distribution, sign errors in
   distribution, moving terms without changing sign, changing one side only, wrong inverse
   operation, combining unlike terms, like-term arithmetic errors, fraction slips). Each returns
   what changed, a question, and a 3-level hint ladder ending in a micro-example.
3. **Hint ladder:** nudge -> clue -> worked micro-example with different numbers. Never the
   answer line.
4. **Mastery map:** concept graph with Bayesian Knowledge Tracing estimates, attempts, hint use,
   and "practice this" links. Includes a smart pick for the weakest concept.
5. **Classroom view:** sample class of 28 simulated students with ranked misconceptions, a
   concept-by-misconception heatmap, and an assignable practice set.
6. **Evidence page:** evaluation results from a labeled synthetic test set, design principles,
   architecture, limitations, and real citations.
7. **Local-first state:** progress, sessions, and repair counts in `localStorage`; demo learner
   can be loaded; everything resets cleanly.

## Pages / Screens
| Page | Purpose | Key Elements |
| --- | --- | --- |
| Workbench | Solve one step at a time | Problem card, step notebook, keypad, coach panel, hint ladder, solved summary |
| Mastery | See what is actually learned | Stat strip, concept graph, concept cards, BKT explanation, demo/fresh toggles |
| Classroom | See the pattern behind scores | Sample-data banner, ranking of misconceptions, heatmap, roster, practice links |
| Evidence | Show the work behind the work | Eval metrics table, design principles, architecture diagram, limitations, citations |

## User Flow
1. Land on Workbench with problem 1 loaded.
2. Type or key in the next line (for example `3x = 15`).
3. Valid steps are added with a note. An invalid step appears as a coral scratch line; the coach
   explains what changed and asks one question. The student can retry or open a hint.
4. Solving the equation updates mastery and repair counts, and offers the smartest next problem.
5. Mastery shows which concepts need practice. Classroom shows aggregated diagnosis codes.

## Data Model
- `concepts`: `{ [id]: { pKnown, attempts, correct, hints } }` - BKT posterior plus counters.
- `sessions`: `[{ id, problemId, solved, attempts, hints, codes, startedAt, endedAt }]`.
- `repairCounts`: `{ [misconceptionCode]: number }`.
- `pendingRepair`: `{ code, lineIndex } | null`.
- `totalHints`, `totalAttempts`, `problemsSolved`.
- Stored under `localStorage["unstuck.learner.v1"]`. Demo classroom is generated, not stored.

## Backend Needed?
**No.** All math, diagnosis, BKT, and sample data are deterministic and client-side. This means
no accounts, no API keys, no student data leaving the device, and instant loading for judges.

## Domain Constraints
- Linear equations in one variable only. Quadratics return a clear out-of-scope message.
- Exact rational arithmetic; no floating-point comparisons for correctness.
- Feedback is supportive and never shames. No answer reveal during practice.
- No claims of measured learning gains from our own app. The evaluation measures the diagnosis
  engine on synthetic attempts, and we label it that way.

## Success Criteria
- A judge can open the live app, enter a wrong step on problem 4, get the exact misconception
  and a Socratic question, recover, solve the problem, and see mastery change.
- `npm test` passes; `npm run eval` reports high diagnosis accuracy on the labeled synthetic set.
- The page loads with zero console errors. App code makes no network requests after load; the hosting platform adds a page-view analytics beacon.
- A teacher can read the top three misconceptions and assign practice in two clicks.

## What This Is NOT
- Not a general-purpose tutor for every math topic.
- Not an LLM wrapper and not a chat product.
- Not a grading tool or a surveillance dashboard; it stores nothing on a server.

## Out of Scope (Save for Later)
- Free-response "explain it back" grading, LLM-backed dialogue, quadratic systems, teacher accounts,
  class rosters with real student logins, adaptive hint policy learning across students.

## Risk Areas
- Misdiagnosis on unusual wrong steps. Mitigation: prioritized buggy-rule candidates plus a
  careful fallback that describes what changed instead of guessing.
- Input syntax. Mitigation: forgiving parser (implicit multiplication, unicode operators, keypad),
  clear inline errors, examples.
- Overstating evaluation. Mitigation: synthetic-labeled test set, per-code precision/recall,
  limitations section on the Evidence page.
