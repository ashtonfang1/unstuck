/**
 * Demo data: "Maya", a fictional learner with a short practice history.
 * Used for the "Try demo learner" button so reviewers can see a populated
 * Mastery page without practicing first. Clearly labelled as demo data in the UI.
 */
import { CONCEPTS } from './curriculum.js';
import { bktPrior, bktUpdate, paramsFor } from './bkt.js';
import { createFreshLearner } from './learner.js';

const DEMO_HISTORY = {
  'inverse-ops': [true, false, true, true],
  'like-terms': [false, true, false, true],
  distribution: [false, true, true, false, true],
  'two-step': [true, false, true, true],
  'variables-both-sides': [false, false, true, true, false],
  fractions: []
};

const DEMO_HINTS = {
  'inverse-ops': 1,
  'like-terms': 2,
  distribution: 3,
  'two-step': 1,
  'variables-both-sides': 2,
  fractions: 0
};

const DEMO_SESSIONS = [
  {
    id: 'demo-session-5',
    problemId: 'fractions',
    title: 'A fraction to undo',
    solved: false,
    invalidSteps: 1,
    validSteps: 1,
    hints: 2,
    codes: ['distribute_partial'],
    startedAt: '2026-12-12T15:40:00.000Z',
    endedAt: '2026-12-12T15:46:00.000Z'
  },
  {
    id: 'demo-session-4',
    problemId: 'distribute-both',
    title: 'Distribute on both sides',
    solved: true,
    invalidSteps: 2,
    validSteps: 4,
    hints: 2,
    codes: ['distribute_partial', 'distribute_sign'],
    startedAt: '2026-12-11T16:05:00.000Z',
    endedAt: '2026-12-11T16:16:00.000Z'
  },
  {
    id: 'demo-session-3',
    problemId: 'negative-distribute',
    title: 'A negative factor',
    solved: true,
    invalidSteps: 1,
    validSteps: 3,
    hints: 1,
    codes: ['distribute_partial'],
    startedAt: '2026-12-10T16:20:00.000Z',
    endedAt: '2026-12-10T16:29:00.000Z'
  },
  {
    id: 'demo-session-2',
    problemId: 'combine-first',
    title: 'Collect like terms first',
    solved: true,
    invalidSteps: 2,
    validSteps: 3,
    hints: 1,
    codes: ['combine_unlike', 'combine_dropped'],
    startedAt: '2026-12-09T15:55:00.000Z',
    endedAt: '2026-12-09T16:04:00.000Z'
  },
  {
    id: 'demo-session-1',
    problemId: 'two-step-warmup',
    title: 'Warm-up',
    solved: true,
    invalidSteps: 1,
    validSteps: 2,
    hints: 1,
    codes: ['move_term_sign'],
    startedAt: '2026-12-08T17:10:00.000Z',
    endedAt: '2026-12-08T17:16:00.000Z'
  }
];

function round4(x) {
  return Math.round(x * 10000) / 10000;
}

export function createDemoLearner() {
  const fresh = createFreshLearner();
  const concepts = {};
  for (const c of CONCEPTS) {
    const outcomes = DEMO_HISTORY[c.id] || [];
    let p = bktPrior(c.id);
    for (const ok of outcomes) p = bktUpdate(p, ok, paramsFor(c.id));
    concepts[c.id] = {
      pKnown: round4(p),
      attempts: outcomes.length,
      correct: outcomes.filter(Boolean).length,
      hints: DEMO_HINTS[c.id] || 0
    };
  }
  const sessions = DEMO_SESSIONS.map((s) => ({ ...s, codes: [...s.codes] }));
  const misconceptionCounts = {};
  let totalInvalid = 0;
  for (const s of sessions) {
    for (const code of s.codes) {
      misconceptionCounts[code] = (misconceptionCounts[code] || 0) + 1;
      totalInvalid += 1;
    }
  }
  return {
    ...fresh,
    concepts,
    sessions,
    misconceptionCounts,
    repairCounts: {
      distribute_partial: 2,
      distribute_sign: 1,
      combine_unlike: 1,
      move_term_sign: 1
    },
    pendingRepair: null,
    totalAttempts: sessions.reduce((acc, s) => acc + s.validSteps + s.invalidSteps, 0) + 1,
    totalHints: sessions.reduce((acc, s) => acc + s.hints, 0),
    problemsSolved: sessions.filter((s) => s.solved).length,
    lastWorked: sessions[0].endedAt,
    isDemo: true
  };
}
