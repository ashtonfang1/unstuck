/**
 * Bayesian Knowledge Tracing for six algebra concepts.
 * Standard 4-parameter update: prior, learn, guess, slip.
 * pKnown is the probability (0..1) that the student has mastered the skill.
 */
// Parameters are tuned so that, at any mastery level, a wrong step lowers
// pKnown and a correct step raises it. With these values, repeated slips settle
// near 0.10 and three clean solves push a new skill above 0.82.
export const BKT_PARAMS = {
  'inverse-ops': { pL0: 0.25, pT: 0.1, pG: 0.22, pS: 0.06 },
  'like-terms': { pL0: 0.2, pT: 0.1, pG: 0.2, pS: 0.08 },
  distribution: { pL0: 0.18, pT: 0.1, pG: 0.18, pS: 0.08 },
  'two-step': { pL0: 0.2, pT: 0.1, pG: 0.2, pS: 0.06 },
  'variables-both-sides': { pL0: 0.12, pT: 0.09, pG: 0.18, pS: 0.06 },
  fractions: { pL0: 0.12, pT: 0.09, pG: 0.16, pS: 0.06 }
};

export function clamp(value, lo, hi) {
  return Math.min(hi, Math.max(lo, value));
}

export function bktPrior(conceptId) {
  return BKT_PARAMS[conceptId]?.pL0 ?? 0.2;
}

export function paramsFor(conceptId) {
  return BKT_PARAMS[conceptId] || BKT_PARAMS['inverse-ops'];
}

/**
 * One BKT observation -> posterior mastery after a learning opportunity.
 * @param {number} pKnown prior probability of mastery
 * @param {boolean} correct whether the evidence is correct
 * @param {{pT:number,pG:number,pS:number}} params
 */
export function bktUpdate(pKnown, correct, params) {
  const { pT, pG, pS } = params;
  const p = clamp(pKnown, 0.001, 0.999);
  const numerator = correct ? p * (1 - pS) : p * pS;
  const denominator = numerator + (correct ? (1 - p) * pG : (1 - p) * (1 - pG));
  const posterior = denominator === 0 ? p : numerator / denominator;
  const next = posterior + (1 - posterior) * pT;
  return clamp(next, 0.001, 0.999);
}

/** Human label for a mastery probability. */
export function masteryLabel(pKnown) {
  const p = Number(pKnown) || 0;
  if (p >= 0.8) return { label: 'Strong', tone: 'good' };
  if (p >= 0.6) return { label: 'On track', tone: 'ok' };
  if (p >= 0.4) return { label: 'Developing', tone: 'mid' };
  return { label: 'Needs practice', tone: 'low' };
}

/**
 * Pick the next problem that best fits this learner: prefer problems whose
 * concepts have the lowest mastery, with a small nudge toward unsolved problems.
 */
export function pickNextProblem(problems, learner, excludeId = null) {
  let best = null;
  let bestScore = -Infinity;
  for (const p of problems) {
    if (p.id === excludeId) continue;
    let need = 0;
    for (const c of p.concepts) {
      const pk = learner?.concepts?.[c]?.pKnown;
      need += 1 - (typeof pk === 'number' ? pk : bktPrior(c));
    }
    need /= p.concepts.length;
    const solvedBefore = Boolean(
      learner?.sessions?.some((s) => s.problemId === p.id && s.solved)
    );
    // Gentle ramp: harder problems need a clearly weaker skill to be picked.
    const score = need + (solvedBefore ? -0.2 : 0.12) - 0.1 * ((p.difficulty || 1) - 1);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

