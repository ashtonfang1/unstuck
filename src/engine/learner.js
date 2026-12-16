/**
 * Local learner model: concept mastery (BKT), misconception counts, repair
 * counts, and session history. Stored only in this browser's localStorage.
 */
import { CONCEPTS } from './curriculum.js';
import { bktPrior, bktUpdate, paramsFor } from './bkt.js';

export const STORAGE_KEY = 'unstuck.learner.v1';
export const SCHEMA_VERSION = 1;

function clone(state) {
  return JSON.parse(JSON.stringify(state));
}

function ensureConcept(state, conceptId) {
  if (!state.concepts[conceptId]) {
    state.concepts[conceptId] = { pKnown: bktPrior(conceptId), attempts: 0, correct: 0, hints: 0 };
  }
  return state.concepts[conceptId];
}

export function createFreshLearner() {
  const concepts = {};
  for (const c of CONCEPTS) {
    concepts[c.id] = { pKnown: bktPrior(c.id), attempts: 0, correct: 0, hints: 0 };
  }
  return {
    version: SCHEMA_VERSION,
    concepts,
    sessions: [],
    repairCounts: {},
    misconceptionCounts: {},
    pendingRepair: null,
    totalAttempts: 0,
    totalHints: 0,
    problemsSolved: 0,
    lastWorked: null
  };
}

/** Record that a hint was revealed. */
export function recordHint(state, conceptId) {
  const next = clone(state);
  next.totalHints += 1;
  if (conceptId) ensureConcept(next, conceptId).hints += 1;
  return next;
}

/**
 * Record a graded wrong step. "noop" (same line again) is ignored because it
 * carries no evidence about the concept.
 */
export function recordInvalid(state, diagnosis, problemId) {
  const code = diagnosis?.code || 'not_equivalent';
  if (code === 'noop') return state;
  const conceptId = diagnosis?.conceptId || 'inverse-ops';
  const next = clone(state);
  const c = ensureConcept(next, conceptId);
  c.attempts += 1;
  c.pKnown = bktUpdate(c.pKnown, false, paramsFor(conceptId));
  next.totalAttempts += 1;
  next.misconceptionCounts[code] = (next.misconceptionCounts[code] || 0) + 1;
  next.pendingRepair = { code, conceptId, problemId };
  return next;
}

/** Record a correct step that follows a diagnosed slip (the repair). */
export function recordValidStep(state) {
  if (!state.pendingRepair) return state;
  const next = clone(state);
  const code = next.pendingRepair.code;
  next.repairCounts[code] = (next.repairCounts[code] || 0) + 1;
  next.pendingRepair = null;
  return next;
}

/** Record that the problem is solved: one correct BKT observation per concept. */
export function recordSolved(state, problem) {
  const next = clone(state);
  for (const cid of problem.concepts) {
    const c = ensureConcept(next, cid);
    c.attempts += 1;
    c.correct += 1;
    c.pKnown = bktUpdate(c.pKnown, true, paramsFor(cid));
  }
  next.totalAttempts += 1;
  if (next.pendingRepair) {
    const code = next.pendingRepair.code;
    next.repairCounts[code] = (next.repairCounts[code] || 0) + 1;
    next.pendingRepair = null;
  }
  next.problemsSolved += 1;
  return next;
}

export function recordSession(state, session) {
  const next = clone(state);
  next.sessions = [session, ...(next.sessions || [])].slice(0, 80);
  next.lastWorked = session.endedAt || Date.now();
  return next;
}

export function resetLearner() {
  return createFreshLearner();
}

/** Load from localStorage, falling back to a fresh learner. Safe when storage is blocked. */
export function loadLearner() {
  try {
    if (typeof localStorage === 'undefined') return createFreshLearner();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createFreshLearner();
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== SCHEMA_VERSION) return createFreshLearner();
    const fresh = createFreshLearner();
    const merged = {
      ...fresh,
      ...parsed,
      concepts: { ...fresh.concepts, ...(parsed.concepts || {}) }
    };
    // Repair a partially complete state from older writes.
    if (!Array.isArray(merged.sessions)) merged.sessions = [];
    for (const c of Object.keys(fresh.concepts)) {
      const cur = merged.concepts[c] || {};
      merged.concepts[c] = {
        pKnown: typeof cur.pKnown === 'number' ? cur.pKnown : fresh.concepts[c].pKnown,
        attempts: cur.attempts || 0,
        correct: cur.correct || 0,
        hints: cur.hints || 0
      };
    }
    return merged;
  } catch {
    return createFreshLearner();
  }
}

export function saveLearner(state) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage can be blocked or full (private mode). The app still works for this visit.
  }
}
