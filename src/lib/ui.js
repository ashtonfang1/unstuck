/**
 * Small UI helpers shared by the React views.
 */
import { PROBLEMS } from '../engine/curriculum.js';
import { bktPrior, masteryLabel } from '../engine/bkt.js';
import { MISCONCEPTION_INFO } from '../engine/diagnose.js';

export const TONES = {
  good: { bg: '#e1eee6', border: '#3a7a5e', text: '#1e4a3a', bar: '#3a7a5e' },
  ok: { bg: '#eef2df', border: '#8c9b52', text: '#4c5a25', bar: '#8c9b52' },
  mid: { bg: '#f9ecd1', border: '#c38b2f', text: '#6f4b12', bar: '#c38b2f' },
  low: { bg: '#fbe5dd', border: '#cf6440', text: '#7d3220', bar: '#cf6440' },
  none: { bg: '#f4eee2', border: '#c9bca5', text: '#6b6558', bar: '#c9bca5' }
};

export const TONE_LABELS = [
  ['good', 'Strong'],
  ['ok', 'On track'],
  ['mid', 'Developing'],
  ['low', 'Needs practice'],
  ['none', 'Not started']
];

export const CONCEPT_SHORT = {
  'inverse-ops': 'Inverse ops',
  'like-terms': 'Like terms',
  distribution: 'Distribute',
  'two-step': 'Two-step',
  'variables-both-sides': 'Both sides',
  fractions: 'Fractions'
};

/** Mastery status for a concept. Concepts with no attempts yet are "Not started". */
export function conceptStatus(learner, conceptId) {
  const c = learner?.concepts?.[conceptId];
  const attempts = c?.attempts || 0;
  const pKnown = typeof c?.pKnown === 'number' ? c.pKnown : bktPrior(conceptId);
  if (attempts === 0) return { tone: 'none', label: 'Not started', pKnown, attempts: 0 };
  const meta = masteryLabel(pKnown);
  return { tone: meta.tone, label: meta.label, pKnown, attempts };
}

export function pct(p) {
  return Math.round((Number(p) || 0) * 100);
}

export function sumRepairs(learner) {
  return Object.values(learner?.repairCounts || {}).reduce((a, b) => a + b, 0);
}

export function sumSessions(learner) {
  return Array.isArray(learner?.sessions) ? learner.sessions.length : 0;
}

/** Misconception codes ordered by how often this learner produced them. */
export function learnerTopCodes(learner, limit = 4) {
  return Object.entries(learner?.misconceptionCounts || {})
    .filter(([code, count]) => count > 0 && code !== 'noop')
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([code]) => code);
}

/**
 * Turn diagnosis codes into a small practice set: a greedy pick of problems that
 * cover the most weak concepts, preferring easier problems on ties.
 */
export function practiceSetForCodes(codes, max = 3) {
  const targets = [];
  for (const code of codes) {
    const cid = MISCONCEPTION_INFO[code]?.conceptId;
    if (cid && !targets.includes(cid)) targets.push(cid);
  }
  const targetConcepts = targets.length ? targets : ['inverse-ops', 'distribution', 'like-terms'];
  const chosen = [];
  const covered = new Set();
  // First pass: cover as many target concepts as possible.
  let guard = 0;
  while (chosen.length < max && guard < 10) {
    guard += 1;
    let best = null;
    let bestScore = -Infinity;
    for (let i = 0; i < PROBLEMS.length; i++) {
      const p = PROBLEMS[i];
      if (chosen.includes(p)) continue;
      const gain = p.concepts.filter((c) => targetConcepts.includes(c) && !covered.has(c)).length;
      if (gain === 0) continue;
      const score = gain * 10 - p.difficulty;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    if (!best) break;
    chosen.push(best);
    for (const c of best.concepts) {
      if (targetConcepts.includes(c)) covered.add(c);
    }
  }
  // Second pass: a little spaced practice with the remaining bank problems.
  for (const p of PROBLEMS) {
    if (chosen.length >= max) break;
    if (!chosen.includes(p)) chosen.push(p);
  }
  return { targetConcepts, problems: chosen.slice(0, max) };
}

export function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
