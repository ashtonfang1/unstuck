import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Frac } from '../src/engine/rational.js';
import {
  parseEquation,
  solveEquation,
  prettify,
  isEquivalent,
  isolatedValue,
  equationSignature,
  MathInputError,
  OutOfScopeError
} from '../src/engine/parser.js';
import { checkStep } from '../src/engine/checker.js';
import { PROBLEMS, PROBLEM_BY_ID, CONCEPTS, MICRO_LESSONS } from '../src/engine/curriculum.js';
import { BKT_PARAMS, bktUpdate, pickNextProblem, masteryLabel, bktPrior } from '../src/engine/bkt.js';
import {
  createFreshLearner,
  recordInvalid,
  recordValidStep,
  recordSolved,
  recordHint,
  recordSession
} from '../src/engine/learner.js';
import { createDemoLearner } from '../src/engine/demo.js';
import { buildClassroom } from '../src/engine/classroom.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

/* ---------------- rational arithmetic ---------------- */

test('Frac keeps exact rational values', () => {
  assert.equal(new Frac(1, 3).add(new Frac(1, 6)).toString(), '1/2');
  assert.equal(new Frac(2, 4).toString(), '1/2');
  assert.equal(new Frac(3, -6).toString(), '-1/2');
  assert.equal(new Frac(2, 3).mul(new Frac(3, 2)).toString(), '1');
  assert.equal(new Frac(1, 2).div(new Frac(1, 4)).toString(), '2');
  assert.equal(new Frac(3, 2).pow(2).toString(), '9/4');
  assert.equal(new Frac(2, 3).pow(-2).toString(), '9/4');
  assert.equal(Frac.fromDecimal('1.25').toString(), '5/4');
  assert.equal(Frac.fromDecimal('0.5').sub(new Frac(1, 2)).toString(), '0');
  assert.equal(new Frac(0, 5).isZero(), true);
  assert.throws(() => new Frac(1, 0), /Division by zero/);
  assert.throws(() => new Frac(1.5, 1), /integer/);
  assert.equal(new Frac(-3, 4).toDisplay(), '−3/4');
});

/* ---------------- parser and input ---------------- */

test('prettify gives readable, re-parseable math', () => {
  assert.equal(prettify('-2(x - 3) + 4x = 14'), '−2(x − 3) + 4x = 14');
  assert.equal(prettify('3x+4=19'), '3x + 4 = 19');
  assert.equal(prettify('−2(x − 3) + 4x = 14'), '−2(x − 3) + 4x = 14');
  assert.equal(prettify('5x - (-3) = 2'), '5x − (−3) = 2');
  assert.equal(prettify('x/3 + 2 = 4'), 'x/3 + 2 = 4');
  assert.equal(prettify('2(x + 3) = 14'), '2(x + 3) = 14');
});

test('unicode and implicit-multiplication inputs parse correctly', () => {
  const eq = parseEquation('−2(x − 3) + 4x = 14');
  assert.equal(solveEquation(eq).value.toString(), '4');
  assert.equal(solveEquation('2(x+3) = 14').value.toString(), '4');
  assert.equal(solveEquation('(x + 2) ÷ 3 = 4').value.toString(), '10');
  assert.equal(solveEquation('(6x - 8)/2 = 2x + 6').value.toString(), '10');
  assert.equal(solveEquation('4(2x - 1) = 2(x + 7)').value.toString(), '3');
  assert.equal(solveEquation('7x − 3x + 5 = 25').value.toString(), '5');
  assert.equal(solveEquation('5x - 4 = 3x + 10').value.toString(), '7');
  assert.equal(solveEquation('x = 15/3').value.toString(), '5');
  assert.equal(solveEquation('x = 5 + 2').value.toString(), '7');
});

test('every curriculum problem solves to its stated integer answer', () => {
  const ids = new Set();
  for (const p of PROBLEMS) {
    assert.ok(!ids.has(p.id), `duplicate problem id ${p.id}`);
    ids.add(p.id);
    const solved = solveEquation(p.equation);
    assert.equal(solved.kind, 'unique');
    assert.ok(solved.value.equals(new Frac(p.answer, 1)), `${p.id}: ${p.equation} should solve to ${p.answer}`);
    assert.ok(Number.isInteger(p.answer));
    for (const c of p.concepts) {
      assert.ok(CONCEPTS.some((cc) => cc.id === c), `${p.id}: unknown concept ${c}`);
    }
    assert.ok(MICRO_LESSONS[p.concepts[0]], `${p.id}: missing micro-lesson`);
  }
  assert.equal(PROBLEMS.length, 8);
  assert.equal(CONCEPTS.length, 6);
});

test('equivalence and isolation use exact solution sets', () => {
  assert.equal(isEquivalent(parseEquation('2(x + 3) = 14'), parseEquation('2x + 6 = 14')), true);
  assert.equal(isEquivalent(parseEquation('2(x + 3) = 14'), parseEquation('x + 3 = 7')), true);
  assert.equal(isEquivalent(parseEquation('2(x + 3) = 14'), parseEquation('2x + 3 = 14')), false);
  // x/3 + 2/3 = 4 has the same solution as (x + 2)/3 = 4 (distributing a division is valid)
  assert.equal(isEquivalent(parseEquation('(x + 2)/3 = 4'), parseEquation('x/3 + 2/3 = 4')), true);
  assert.equal(isolatedValue(parseEquation('x = 5')).toString(), '5');
  assert.equal(isolatedValue(parseEquation('5 = x')).toString(), '5');
  assert.equal(isolatedValue(parseEquation('x = 15/3')).toString(), '5');
  assert.equal(isolatedValue(parseEquation('2x = 10')), null);
  assert.equal(isolatedValue(parseEquation('x + 1 = 6')), null);
  assert.equal(equationSignature(parseEquation('x + 1 = x + 2')), 'none');
  assert.equal(equationSignature(parseEquation('2(x + 1) = 2x + 2')), 'all');
});

test('linear-only scope: nonlinear expressions raise OutOfScopeError', () => {
  assert.throws(() => equationSignature(parseEquation('x^2 = 4')), OutOfScopeError);
  assert.throws(() => equationSignature(parseEquation('x(x + 1) = 2')), OutOfScopeError);
  assert.throws(() => equationSignature(parseEquation('2/x = 4')), OutOfScopeError);
  assert.throws(() => equationSignature(parseEquation('x^5 = 1')), OutOfScopeError);
  assert.throws(() => equationSignature(parseEquation('3/0 = 1')), /zero|undefined/i);
});

test('bad input gets a specific, friendly syntax message', () => {
  const bad = [
    '',
    '3x + 4',
    '2(x + 3 = 14',
    '2x + 3) = 14',
    '= 5',
    'x = ',
    '2y = 4',
    'x = 5 = 6',
    '2x @ 3 = 4',
    '1.2.3x = 4',
    'x + = 4'
  ];
  for (const input of bad) {
    assert.throws(
      () => parseEquation(input),
      (err) => err instanceof MathInputError && err.message.length > 10,
      `expected a friendly MathInputError for ${JSON.stringify(input)}`
    );
  }
});

/* ---------------- step checker ---------------- */

test('checkStep accepts equivalent steps and detects a solved equation', () => {
  const p = PROBLEM_BY_ID['two-step-warmup'];
  const valid = checkStep(p, null, '3x = 15');
  assert.equal(valid.status, 'valid');
  assert.equal(valid.ok, undefined); // API is status-based
  assert.equal(valid.currentText, '3x = 15');
  assert.match(valid.transformNote, /same operation|Simplified|equivalent/);

  const solved = checkStep(p, '3x = 15', 'x = 5');
  assert.equal(solved.status, 'solved');
  assert.ok(solved.value.equals(new Frac(5, 1)));
  assert.equal(solved.transformNote, 'Isolated x.');

  const solvedDirect = checkStep(p, null, '5 = x');
  assert.equal(solvedDirect.status, 'solved');

  const swapped = checkStep(p, '3x = 15', '15 = 3x');
  assert.equal(swapped.status, 'valid');
  assert.equal(swapped.transformNote, 'Flipped the equation.');

  const noop = checkStep(p, null, '3x + 4 = 19');
  assert.equal(noop.status, 'invalid');
  assert.equal(noop.diagnosis.code, 'noop');
});

test('checkStep reports syntax and out-of-scope problems without a diagnosis', () => {
  const p = PROBLEM_BY_ID['two-step-warmup'];
  const syn = checkStep(p, null, '3x + 4 =');
  assert.equal(syn.status, 'syntax');
  assert.ok(syn.error.message.length > 5);
  const empty = checkStep(p, null, '   ');
  assert.equal(empty.status, 'syntax');

  const oos = checkStep(p, null, 'x^2 + 4 = 19');
  assert.equal(oos.status, 'out-of-scope');
  assert.match(oos.error.message, /linear/i);
});

test('checkStep names misconceptions with a Socratic diagnosis', () => {
  const cases = [
    ['distribute-pos', null, '2x + 3 = 14', 'distribute_partial', 'distribution'],
    ['distribute-pos', null, '2x - 6 = 14', 'distribute_sign', 'distribution'],
    ['distribute-pos', null, 'x + 3 = 14', 'one_side_only', 'inverse-ops'],
    ['combine-first', null, '9x = 25', 'combine_unlike', 'like-terms'],
    ['combine-first', null, '4x = 25', 'combine_dropped', 'like-terms'],
    ['both-sides', null, '2x = 6', 'move_term_sign', 'variables-both-sides'],
    ['two-step-warmup', '3x = 15', 'x = 45', 'wrong_inverse', 'two-step'],
    ['two-step-warmup', '3x = 15', 'x = 15', 'forgot_divide', 'two-step'],
    ['fractions', null, 'x + 2/3 = 4', 'distribute_partial', 'distribution'],
    ['fractions', null, 'x + 2 = 4', 'one_side_only', 'fractions'],
    ['half-binomial', null, '3x - 8 = 2x + 6', 'distribute_partial', 'distribution']
  ];
  for (const [pid, prev, input, code, conceptId] of cases) {
    const res = checkStep(PROBLEM_BY_ID[pid], prev, input);
    assert.equal(res.status, 'invalid', `${pid}: ${input}`);
    assert.equal(res.diagnosis.code, code, `${pid}: ${input}`);
    assert.equal(res.diagnosis.conceptId, conceptId, `${pid}: ${input}`);
    assert.ok(res.diagnosis.title.length > 3);
    assert.ok(res.diagnosis.whatChanged.length > 25, 'message explains what changed');
    assert.ok(res.diagnosis.question.trim().endsWith('?'), 'question is a question');
    assert.equal(res.diagnosis.hints.length, 3);
    assert.ok(res.diagnosis.hints[2].startsWith('Example with different numbers'));
  }
});

test('diagnosis message references the actual factor and inner expression', () => {
  const res = checkStep(PROBLEM_BY_ID['negative-distribute'], null, '-2x - 3 + 4x = 14');
  assert.equal(res.status, 'invalid');
  assert.match(res.diagnosis.whatChanged, /−2/);
  assert.match(res.diagnosis.whatChanged, /x − 3/);
  assert.match(res.diagnosis.hints[2], /Example with different numbers: −3\(x − 4\)/);
});

test('a wrong final answer is explained with the isolated value', () => {
  const res = checkStep(PROBLEM_BY_ID['distribute-both'], '6x - 4 = 14', 'x = 2');
  assert.equal(res.status, 'invalid');
  assert.equal(res.diagnosis.code, 'not_equivalent');
  assert.match(res.diagnosis.whatChanged, /x = 2/);
  assert.match(res.diagnosis.question, /Substitute/);
});

test('transform notes describe the real move', () => {
  assert.equal(checkStep(PROBLEM_BY_ID['distribute-pos'], null, '2x + 6 = 14').transformNote, 'Expanded the parentheses.');
  assert.equal(checkStep(PROBLEM_BY_ID['fractions'], null, 'x + 2 = 12').transformNote, 'Cleared the fraction.');
  assert.equal(checkStep(PROBLEM_BY_ID['combine-first'], null, '4x + 5 = 25').transformNote, 'Combined like terms.');
  assert.equal(checkStep(PROBLEM_BY_ID['negative-distribute'], null, '2x + 6 = 14').transformNote, 'Expanded the parentheses.');
  assert.equal(checkStep(PROBLEM_BY_ID['distribute-pos'], '2x + 6 = 14', 'x + 3 = 7').transformNote, 'Applied the same operation to both sides.');
  assert.equal(checkStep(PROBLEM_BY_ID['fractions'], null, 'x/3 + 2/3 = 4').transformNote, 'Split the fraction.');
});

/* ---------------- BKT and learner state ---------------- */

test('BKT updates move in the right direction and stay in bounds', () => {
  for (const c of CONCEPTS) {
    const params = BKT_PARAMS[c.id];
    assert.ok(params, `params for ${c.id}`);
    const prior = bktPrior(c.id);
    assert.ok(prior > 0 && prior < 1);
    const up = bktUpdate(prior, true, params);
    const down = bktUpdate(prior, false, params);
    assert.ok(up > prior, `${c.id}: correct evidence raises pKnown`);
    assert.ok(down < prior, `${c.id}: wrong evidence lowers pKnown`);
    assert.ok(up <= 0.999 && down >= 0.001);
    // repeated evidence stays bounded
    let p = prior;
    for (let i = 0; i < 40; i++) p = bktUpdate(p, true, params);
    assert.ok(p <= 0.999 && p > 0.95, `${c.id}: saturates near 1`);
    for (let i = 0; i < 40; i++) p = bktUpdate(p, false, params);
    assert.ok(p >= 0.001 && p < 0.15, `${c.id}: repeated slips drop near 0.1 (got ${p})`);
    assert.ok(p < prior, `${c.id}: the floor after repeated slips is below the prior`);
  }
  assert.equal(masteryLabel(0.9).label, 'Strong');
  assert.equal(masteryLabel(0.65).label, 'On track');
  assert.equal(masteryLabel(0.45).label, 'Developing');
  assert.equal(masteryLabel(0.2).label, 'Needs practice');
});

test('pickNextProblem chooses weak skills and respects exclusion', () => {
  const fresh = createFreshLearner();
  const first = pickNextProblem(PROBLEMS, fresh);
  assert.equal(first.id, 'distribute-pos');
  const notFirst = pickNextProblem(PROBLEMS, fresh, 'distribute-pos');
  assert.notEqual(notFirst.id, 'distribute-pos');
  assert.ok(PROBLEMS.some((p) => p.id === notFirst.id));

  // Master everything except fractions: a fractions problem should come next.
  const skewed = createFreshLearner();
  for (const c of Object.keys(skewed.concepts)) skewed.concepts[c].pKnown = 0.95;
  skewed.concepts.fractions.pKnown = 0.05;
  const next = pickNextProblem(PROBLEMS, skewed);
  assert.ok(next.concepts.includes('fractions'), `expected a fractions problem, got ${next.id}`);

  // Solving the current pick makes the next pick move on to something else.
  const solvedState = {
    ...fresh,
    sessions: [{ problemId: first.id, solved: true }]
  };
  const after = pickNextProblem(PROBLEMS, solvedState);
  assert.notEqual(after.id, first.id, 'a solved problem is less attractive than before');
  const excluded = pickNextProblem(PROBLEMS, fresh, first.id);
  assert.notEqual(excluded.id, first.id);
  // Excluding candidates still returns a real problem.
  for (const p of PROBLEMS) {
    const pick = pickNextProblem(PROBLEMS, fresh, p.id);
    assert.ok(pick && pick.id !== p.id);
  }
});

test('learner state records mistakes, repairs, solves, hints, and sessions immutably', () => {
  let state = createFreshLearner();
  const problem = PROBLEM_BY_ID['distribute-pos'];
  const start = state;

  state = recordHint(state, 'distribution');
  assert.equal(state.totalHints, 1);
  assert.equal(state.concepts.distribution.hints, 1);
  assert.equal(start.totalHints, 0, 'original state is not mutated');

  const afterWrong = recordInvalid(state, { code: 'distribute_partial', conceptId: 'distribution' }, problem.id);
  assert.equal(afterWrong.totalAttempts, 1);
  assert.equal(afterWrong.concepts.distribution.attempts, 1);
  assert.ok(afterWrong.concepts.distribution.pKnown < state.concepts.distribution.pKnown);
  assert.equal(afterWrong.misconceptionCounts.distribute_partial, 1);
  assert.deepEqual(afterWrong.pendingRepair, { code: 'distribute_partial', conceptId: 'distribution', problemId: problem.id });

  // "noop" carries no evidence
  const afterNoop = recordInvalid(afterWrong, { code: 'noop', conceptId: 'inverse-ops' }, problem.id);
  assert.equal(afterNoop, afterWrong);

  const afterRepair = recordValidStep(afterWrong);
  assert.equal(afterRepair.repairCounts.distribute_partial, 1);
  assert.equal(afterRepair.pendingRepair, null);

  const afterSolve = recordSolved(afterWrong, problem);
  assert.equal(afterSolve.problemsSolved, 1);
  assert.equal(afterSolve.repairCounts.distribute_partial, 1);
  assert.equal(afterSolve.pendingRepair, null);
  assert.ok(afterSolve.concepts.distribution.pKnown > afterWrong.concepts.distribution.pKnown);
  assert.ok(afterSolve.concepts['two-step'].pKnown > afterWrong.concepts['two-step'].pKnown);
  const solvedTwice = recordSolved(afterSolve, problem);
  assert.equal(solvedTwice.problemsSolved, 2);
  assert.equal(solvedTwice.sessions.length, 0);

  const withSession = recordSession(solvedTwice, {
    id: 's1', problemId: problem.id, solved: true, invalidSteps: 1, validSteps: 3, hints: 1,
    codes: ['distribute_partial'], startedAt: 1, endedAt: 2
  });
  assert.equal(withSession.sessions.length, 1);
  assert.equal(withSession.lastWorked, 2);
  assert.equal(recordValidStep(createFreshLearner()).pendingRepair, null);
});

test('loadLearner falls back to a fresh learner without browser storage', async () => {
  const mod = await import('../src/engine/learner.js');
  const fresh = mod.loadLearner();
  assert.equal(fresh.version, 1);
  assert.equal(fresh.totalAttempts, 0);
  assert.deepEqual(Object.keys(fresh.concepts).sort(), CONCEPTS.map((c) => c.id).sort());
  // saveLearner must not throw in Node (no localStorage)
  assert.doesNotThrow(() => mod.saveLearner(fresh));
});

/* ---------------- demo data and classroom ---------------- */

test('demo learner has a varied, plausible profile', () => {
  const demo = createDemoLearner();
  assert.equal(demo.sessions.length, 5);
  assert.equal(demo.problemsSolved, 4);
  assert.equal(demo.isDemo, true);
  for (const c of CONCEPTS) {
    const p = demo.concepts[c.id].pKnown;
    assert.ok(p > 0 && p < 1, `${c.id} pKnown in (0,1)`);
  }
  assert.ok(demo.concepts['inverse-ops'].pKnown > 0.8);
  assert.ok(demo.concepts.distribution.pKnown > 0.6 && demo.concepts.distribution.pKnown < 0.8);
  assert.ok(demo.concepts['variables-both-sides'].pKnown < 0.4);
  assert.equal(demo.concepts.fractions.attempts, 0);
  assert.equal(demo.pendingRepair, null);
  // Fresh copies each time
  const again = createDemoLearner();
  assert.notEqual(demo, again);
  assert.notEqual(demo.sessions, again.sessions);
});

test('classroom roster is deterministic, complete, and internally consistent', () => {
  const a = buildClassroom();
  const b = buildClassroom();
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.equal(a.students.length, 28);
  assert.notEqual(buildClassroom(7).students[0].name === a.students[0].name && JSON.stringify(buildClassroom(7)) === JSON.stringify(a), true);

  for (const s of a.students) {
    const sum = Object.values(s.counts).reduce((x, y) => x + y, 0);
    assert.equal(s.incidents, sum);
    assert.ok(s.mastery && Object.keys(s.mastery).length === CONCEPTS.length);
    for (const c of CONCEPTS) assert.ok(s.mastery[c.id] > 0 && s.mastery[c.id] < 1);
    if (s.topCode) assert.ok(s.counts[s.topCode] >= Math.max(...Object.values(s.counts)));
  }
  const sorted = [...a.codeTotals].sort((x, y) => y.count - x.count);
  assert.deepEqual(a.codeTotals.map((x) => x.count), sorted.map((x) => x.count));
  assert.equal(a.totals.students, 28);
  assert.equal(a.totals.totalIncidents, a.codeTotals.reduce((acc, x) => acc + x.count, 0));
  assert.ok(a.totals.affectedStudents > 20 && a.totals.affectedStudents <= 28);
  assert.ok(a.totals.repairRate > 0.3 && a.totals.repairRate < 0.9);
  assert.equal(a.conceptSummary.length, CONCEPTS.length);
  assert.equal(a.matrix.length, 6);
  for (const row of a.matrix) {
    for (const c of CONCEPTS) assert.ok(Number.isInteger(row.cells[c.id]) && row.cells[c.id] >= 0);
  }
  assert.ok(a.topMisconceptions[0].count >= a.topMisconceptions[1].count);
});

/* ---------------- evaluation dataset and stored results ---------------- */

test('evaluation dataset is complete and stored results match it', () => {
  const cases = JSON.parse(readFileSync(join(root, 'eval', 'cases.json'), 'utf8'));
  const results = JSON.parse(readFileSync(join(root, 'src', 'data', 'eval-results.json'), 'utf8'));
  assert.ok(cases.length >= 100, 'at least 100 curated cases');
  const ids = new Set(cases.map((c) => c.id));
  assert.equal(ids.size, cases.length, 'case ids are unique');
  for (const c of cases) {
    assert.ok(PROBLEM_BY_ID[c.problemId], `valid problemId for ${c.id}`);
    assert.ok(c.expected, `expected label for ${c.id}`);
  }
  const expectedLabels = new Set(cases.map((c) => c.expected));
  for (const code of ['valid', 'solved', 'noop', 'distribute_partial', 'distribute_sign', 'move_term_sign', 'one_side_only', 'wrong_inverse', 'forgot_divide', 'combine_unlike', 'combine_like_error', 'combine_dropped', 'not_equivalent']) {
    assert.ok(expectedLabels.has(code), `dataset covers ${code}`);
  }
  assert.equal(results.total, cases.length, 'stored results match the current dataset size (run npm run eval)');
  assert.equal(results.correct, cases.length);
  assert.equal(results.accuracy, 1);
  assert.equal(results.mismatches.length, 0);
  assert.equal(results.perClass.length, expectedLabels.size);
  assert.ok(!Number.isNaN(Date.parse(results.generatedAt)));
  for (const p of results.perClass) {
    assert.equal(p.tp + p.fn, p.support);
    assert.ok(p.precision >= 0 && p.precision <= 1);
    assert.ok(p.recall >= 0 && p.recall <= 1);
    assert.ok(p.f1 >= 0 && p.f1 <= 1);
  }
});
