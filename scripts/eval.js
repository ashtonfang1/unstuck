/**
 * Offline evaluation harness for the Unstuck diagnosis engine.
 *
 * Reads eval/cases.json (id, problemId, prev, input, expected), runs every case
 * through the real checker (src/engine/checker.js), and reports accuracy,
 * per-class precision / recall / F1, a confusion matrix, and the list of
 * mismatches. Writes src/data/eval-results.json for the in-app Evidence page.
 *
 * Expected labels:
 *   "valid"  - an accepted equivalent step
 *   "solved" - an accepted final line that isolates the correct x
 *   "noop"   - the same line as the previous line (ignored, not counted)
 *   any code from src/engine/diagnose.js (e.g. "distribute_partial")
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkStep } from '../src/engine/checker.js';
import { PROBLEM_BY_ID } from '../src/engine/curriculum.js';
import { MISCONCEPTION_INFO } from '../src/engine/diagnose.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const casesPath = join(root, 'eval', 'cases.json');
const outPath = join(root, 'src', 'data', 'eval-results.json');

const cases = JSON.parse(readFileSync(casesPath, 'utf8'));
if (!Array.isArray(cases) || cases.length === 0) {
  console.error('eval/cases.json is empty or not an array');
  process.exit(1);
}

const ALLOWED = new Set([
  'valid',
  'solved',
  'noop',
  'distribute_partial',
  'distribute_sign',
  'combine_unlike',
  'combine_like_error',
  'combine_dropped',
  'move_term_sign',
  'one_side_only',
  'wrong_inverse',
  'forgot_divide',
  'not_equivalent'
]);

function labelFor(code) {
  if (code === 'valid') return 'Accepted valid step';
  if (code === 'solved') return 'Solved (correct x isolated)';
  if (code === 'noop') return 'Same line again (no evidence)';
  return MISCONCEPTION_INFO[code]?.title || code;
}

function validateCases() {
  const seen = new Set();
  for (const c of cases) {
    if (!c.id || seen.has(c.id)) throw new Error(`Duplicate or missing case id: ${c.id}`);
    seen.add(c.id);
    if (!PROBLEM_BY_ID[c.problemId]) throw new Error(`Case ${c.id}: unknown problemId ${c.problemId}`);
    if (!ALLOWED.has(c.expected)) throw new Error(`Case ${c.id}: unknown expected label ${c.expected}`);
    if (typeof c.input !== 'string' || !c.input.trim()) throw new Error(`Case ${c.id}: missing input`);
    if (c.prev !== null && c.prev !== undefined && typeof c.prev !== 'string') {
      throw new Error(`Case ${c.id}: prev must be a string or null`);
    }
  }
}

function predict(c) {
  const problem = PROBLEM_BY_ID[c.problemId];
  const result = checkStep(problem, c.prev ?? null, c.input);
  let got;
  if (result.status === 'invalid') got = result.diagnosis.code;
  else if (result.status === 'valid' || result.status === 'solved') got = result.status;
  else got = result.status; // syntax / out-of-scope cannot match a curated label
  return { got, result };
}

function main() {
  validateCases();

  const rows = cases.map((c) => {
    const { got, result } = predict(c);
    return { ...c, got, result };
  });

  const expectedClasses = [];
  for (const c of cases) if (!expectedClasses.includes(c.expected)) expectedClasses.push(c.expected);

  const confusion = {};
  for (const r of rows) {
    if (!confusion[r.expected]) confusion[r.expected] = {};
    confusion[r.expected][r.got] = (confusion[r.expected][r.got] || 0) + 1;
  }

  const perClass = expectedClasses.map((code) => {
    const support = rows.filter((r) => r.expected === code).length;
    const tp = rows.filter((r) => r.expected === code && r.got === code).length;
    const fp = rows.filter((r) => r.expected !== code && r.got === code).length;
    const fn = support - tp;
    const precision = tp + fp === 0 ? 0 : tp / (tp + fp);
    const recall = support === 0 ? 0 : tp / support;
    const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
    return {
      code,
      label: labelFor(code),
      support,
      tp,
      fp,
      fn,
      precision,
      recall,
      f1
    };
  });

  const correct = rows.filter((r) => r.got === r.expected).length;
  const accuracy = correct / rows.length;
  const macroF1 = perClass.reduce((acc, p) => acc + p.f1, 0) / perClass.length;
  const mismatches = rows
    .filter((r) => r.got !== r.expected)
    .map((r) => ({
      id: r.id,
      problemId: r.problemId,
      prev: r.prev ?? null,
      input: r.input,
      expected: r.expected,
      got: r.got,
      status: r.result.status,
      detail: r.result.diagnosis?.whatChanged || r.result.error?.message || ''
    }));

  const results = {
    generatedAt: new Date().toISOString(),
    dataset: 'eval/cases.json',
    engine: 'Unstuck checker (exact rational equivalence + buggy-rule diagnosis)',
    total: rows.length,
    correct,
    accuracy: Number(accuracy.toFixed(4)),
    macroF1: Number(macroF1.toFixed(4)),
    classes: perClass.length,
    perClass: perClass.map((p) => ({
      ...p,
      precision: Number(p.precision.toFixed(4)),
      recall: Number(p.recall.toFixed(4)),
      f1: Number(p.f1.toFixed(4))
    })),
    confusion,
    mismatches
  };

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(results, null, 2)}\n`);

  console.log('Unstuck diagnosis evaluation');
  console.log(`Cases: ${results.total}   Correct: ${results.correct}   Accuracy: ${(accuracy * 100).toFixed(1)}%   Macro F1: ${results.macroF1.toFixed(3)}`);
  console.log('');
  console.log('Per class:');
  const nameWidth = Math.max(...perClass.map((p) => p.code.length), 4);
  console.log(`${'label'.padEnd(nameWidth)}  support   prec   recall     f1`);
  for (const p of perClass) {
    console.log(
      `${p.code.padEnd(nameWidth)}  ${String(p.support).padStart(7)}  ${p.precision.toFixed(3).padStart(6)}  ${p.recall.toFixed(3).padStart(5)}  ${p.f1.toFixed(3).padStart(6)}`
    );
  }
  if (mismatches.length) {
    console.log('');
    console.log(`Mismatches (${mismatches.length}):`);
    for (const m of mismatches) {
      console.log(`  ${m.id}: expected ${m.expected}, got ${m.got} | prev=${m.prev} input=${m.input}`);
      if (m.detail) console.log(`      ${m.detail}`);
    }
  } else {
    console.log('');
    console.log('No mismatches.');
  }
  console.log('');
  console.log(`Wrote ${outPath}`);
  if (mismatches.length) process.exitCode = 1;
}

main();
