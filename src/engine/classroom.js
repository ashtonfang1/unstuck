/**
 * Synthetic class roster for the teacher dashboard.
 * Deterministic (seeded) so screenshots, tests, and the live site always agree.
 * This is demo data generated in the browser; no student data leaves the page.
 */
import { CONCEPTS } from './curriculum.js';
import { MISCONCEPTION_INFO, misconceptionLabel } from './diagnose.js';

export const CLASSROOM_SEED = 20261208;

const NAMES = [
  'Ava T.', 'Noah P.', 'Maya R.', 'Liam K.', 'Sofia G.', 'Ethan W.', 'Zara A.',
  'Mateo C.', 'Priya S.', 'Owen B.', 'Chloe D.', 'Ibrahim H.', 'Nina F.', 'Lucas M.',
  'Amara O.', 'Leo V.', 'Hana Y.', 'Diego L.', 'Ruby N.', 'Caleb J.', 'Ivy Q.',
  'Sam E.', 'Tariq R.', 'Elena U.', 'Finn S.', 'Aisha M.', 'Jonah K.', 'Mei Z.'
];

const CODE_WEIGHTS = [
  ['distribute_partial', 0.22],
  ['move_term_sign', 0.18],
  ['distribute_sign', 0.16],
  ['combine_unlike', 0.11],
  ['one_side_only', 0.1],
  ['wrong_inverse', 0.08],
  ['combine_like_error', 0.06],
  ['forgot_divide', 0.05],
  ['not_equivalent', 0.04]
];

const CONCEPT_IDS = CONCEPTS.map((c) => c.id);

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function pickCode(rand) {
  let r = rand();
  for (const [code, weight] of CODE_WEIGHTS) {
    r -= weight;
    if (r <= 0) return code;
  }
  return CODE_WEIGHTS[CODE_WEIGHTS.length - 1][0];
}

function countInConcept(counts, conceptId) {
  let total = 0;
  for (const [code, count] of Object.entries(counts)) {
    if (MISCONCEPTION_INFO[code]?.conceptId === conceptId) total += count;
  }
  return total;
}

export function buildClassroom(seed = CLASSROOM_SEED) {
  const rand = mulberry32(seed);
  const students = NAMES.map((name, index) => {
    const counts = {};
    const focusCount = rand() < 0.85 ? 1 + Math.floor(rand() * 2) : 0;
    for (let i = 0; i < focusCount; i++) {
      const code = pickCode(rand);
      counts[code] = (counts[code] || 0) + 1 + Math.floor(rand() * 3);
    }
    const extras = Math.floor(rand() * 4);
    for (let i = 0; i < extras; i++) {
      const code = pickCode(rand);
      counts[code] = (counts[code] || 0) + 1;
    }
    const base = 0.4 + rand() * 0.42;
    const mastery = {};
    for (const cid of CONCEPT_IDS) {
      const noise = (rand() - 0.5) * 0.2;
      mastery[cid] = clamp(base + noise - countInConcept(counts, cid) * 0.055, 0.06, 0.96);
    }
    const attempts = 12 + Math.floor(rand() * 18);
    const incidents = Object.values(counts).reduce((a, b) => a + b, 0);
    const solved = Math.max(0, Math.round(attempts * clamp(base + 0.05, 0.25, 0.95)));
    const avgMastery = CONCEPT_IDS.reduce((acc, cid) => acc + mastery[cid], 0) / CONCEPT_IDS.length;
    const repairs = Math.round(incidents * (0.4 + rand() * 0.35));
    const workedRecently = rand() > 0.12;
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const topCode = entries.length ? entries[0][0] : null;
    const status = avgMastery >= 0.72 ? 'On track' : avgMastery >= 0.5 ? 'Watch' : 'Needs support';
    return {
      id: `demo-student-${String(index + 1).padStart(2, '0')}`,
      name,
      attempts,
      solved,
      counts,
      incidents,
      repairs,
      mastery,
      avgMastery,
      topCode,
      topLabel: topCode ? misconceptionLabel(topCode) : null,
      status,
      workedRecently
    };
  });

  const codeTotals = CODE_WEIGHTS
    .map(([code]) => {
      const count = students.reduce((acc, s) => acc + (s.counts[code] || 0), 0);
      const affected = students.filter((s) => (s.counts[code] || 0) > 0).length;
      return {
        code,
        label: misconceptionLabel(code),
        conceptId: MISCONCEPTION_INFO[code].conceptId,
        count,
        students: affected
      };
    })
    .sort((a, b) => b.count - a.count);

  const totalIncidents = students.reduce((acc, s) => acc + s.incidents, 0);
  const totalRepairs = students.reduce((acc, s) => acc + s.repairs, 0);
  const totalAttempts = students.reduce((acc, s) => acc + s.attempts, 0);
  const totalSolved = students.reduce((acc, s) => acc + s.solved, 0);

  const conceptSummary = CONCEPT_IDS.map((cid) => {
    const avg = students.reduce((acc, s) => acc + s.mastery[cid], 0) / students.length;
    const below60 = students.filter((s) => s.mastery[cid] < 0.6).length;
    return { conceptId: cid, avgMastery: avg, below60 };
  }).sort((a, b) => a.avgMastery - b.avgMastery);

  // Heatmap: top misconceptions x concepts = students with that misconception
  // whose mastery in the concept is still below 0.6.
  const topMisconceptions = codeTotals.filter((c) => c.code !== 'not_equivalent').slice(0, 6);
  const matrix = topMisconceptions.map((m) => {
    const cells = {};
    for (const cid of CONCEPT_IDS) {
      cells[cid] = students.filter(
        (s) => (s.counts[m.code] || 0) > 0 && s.mastery[cid] < 0.6
      ).length;
    }
    return { code: m.code, label: m.label, conceptId: m.conceptId, cells };
  });

  const affectedStudents = students.filter((s) => s.incidents > 0).length;

  return {
    seed,
    students,
    codeTotals,
    topMisconceptions,
    conceptSummary,
    matrix,
    totals: {
      students: students.length,
      affectedStudents,
      totalIncidents,
      totalRepairs,
      totalAttempts,
      totalSolved,
      avgMastery: students.reduce((acc, s) => acc + s.avgMastery, 0) / students.length,
      repairRate: totalIncidents ? totalRepairs / totalIncidents : 0
    }
  };
}
