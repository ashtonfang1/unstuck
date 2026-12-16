/**
 * Misconception diagnosis for linear-equation steps.
 *
 * Strategy: generate candidate buggy next-equations from the previous line using
 * a library of common algebra misconceptions (wrong distribution, missing signs,
 * unbalanced moves, wrong inverse operations, combining unlike terms, and so on).
 * If a candidate keeps the same solution set as the student's line, we name that
 * misconception. Otherwise a careful fallback describes exactly what changed.
 */
import { ZERO, ONE } from './rational.js';
import {
  astToText,
  toPoly,
  polyEquals,
  addP,
  subP,
  negP,
  scaleP
} from './parser.js';

export const MISCONCEPTION_INFO = {
  distribute_partial: { title: 'A factor skipped a term', conceptId: 'distribution' },
  distribute_sign: { title: 'A sign inside the parentheses', conceptId: 'distribution' },
  combine_unlike: { title: 'Combining unlike terms', conceptId: 'like-terms' },
  combine_like_error: { title: 'Like terms, arithmetic slip', conceptId: 'like-terms' },
  combine_dropped: { title: 'A term disappeared', conceptId: 'like-terms' },
  move_term_sign: { title: 'A sign did not flip', conceptId: 'inverse-ops' },
  one_side_only: { title: 'Only one side changed', conceptId: 'inverse-ops' },
  wrong_inverse: { title: 'Wrong inverse operation', conceptId: 'two-step' },
  forgot_divide: { title: 'Divided only part of the equation', conceptId: 'two-step' },
  not_equivalent: { title: 'Not equivalent yet', conceptId: 'inverse-ops' },
  noop: { title: 'Nothing changed yet', conceptId: 'inverse-ops' }
};

export function misconceptionLabel(code) {
  return MISCONCEPTION_INFO[code]?.title || 'Reasoning slip';
}

function fmt(f) {
  return f.toDisplay();
}

function fmtSigned(f) {
  return f.n > 0 ? `+ ${fmt(f)}` : fmt(f);
}

function mulLinear(p, q) {
  if (p.a.isZero()) return scaleP(q, p.b);
  if (q.a.isZero()) return scaleP(p, q.b);
  return null;
}

function signatureFromPolys(L, R) {
  const d = subP(L, R);
  if (d.a.isZero()) return d.b.isZero() ? 'all' : 'none';
  return `x=${d.b.neg().div(d.a).toString()}`;
}

/* ------------------------------------------------------------------ */
/* Side-level bugs (distribution, division, combining terms)          */
/* ------------------------------------------------------------------ */

function addDistributionBugs(addBug, k, inner) {
  const pA = toPoly(inner.left);
  const pB = toPoly(inner.right);
  const meta = {
    kind: 'mul',
    factor: k,
    innerText: astToText(inner),
    firstTerm: astToText(inner.left),
    secondTerm: astToText(inner.right)
  };
  if (inner.type === 'add') {
    addBug(addP(scaleP(pA, k), pB), 'distribute_partial', { ...meta, missed: meta.secondTerm });
    addBug(subP(scaleP(pA, k), pB), 'distribute_partial', { ...meta, missed: meta.secondTerm });
    addBug(addP(pA, scaleP(pB, k)), 'distribute_partial', { ...meta, missed: meta.firstTerm });
    addBug(subP(scaleP(pA, k), scaleP(pB, k)), 'distribute_sign', { ...meta, flip: true });
    if (k.n < 0) {
      addBug(addP(scaleP(pA, k.neg()), scaleP(pB, k.neg())), 'distribute_sign', { ...meta, lostNegative: true });
    }
  } else {
    const signedSecond = meta.secondTerm.startsWith('−') ? meta.secondTerm : `−${meta.secondTerm}`;
    addBug(subP(scaleP(pA, k), pB), 'distribute_partial', { ...meta, missed: signedSecond });
    addBug(addP(scaleP(pA, k), pB), 'distribute_partial', { ...meta, missed: signedSecond });
    addBug(subP(pA, scaleP(pB, k)), 'distribute_partial', { ...meta, missed: meta.firstTerm });
    addBug(addP(scaleP(pA, k), scaleP(pB, k)), 'distribute_sign', { ...meta, flip: true });
    if (k.n < 0) {
      addBug(subP(scaleP(pA, k.neg()), scaleP(pB, k.neg())), 'distribute_sign', { ...meta, lostNegative: true });
    }
  }
}

function collectSideBugs(node) {
  const correct = toPoly(node);
  const bugs = [];
  const addBug = (poly, code, meta) => {
    if (poly && !polyEquals(poly, correct)) bugs.push({ poly, code, meta });
  };

  if (node.type === 'add' || node.type === 'sub') {
    const lp = toPoly(node.left);
    const rp = toPoly(node.right);
    for (const b of collectSideBugs(node.left)) {
      addBug(node.type === 'add' ? addP(b.poly, rp) : subP(b.poly, rp), b.code, { ...b.meta, nested: true });
    }
    for (const b of collectSideBugs(node.right)) {
      addBug(node.type === 'add' ? addP(lp, b.poly) : subP(lp, b.poly), b.code, { ...b.meta, nested: true });
    }
  } else if (node.type === 'neg') {
    for (const b of collectSideBugs(node.inner)) {
      addBug(negP(b.poly), b.code, { ...b.meta, nested: true });
    }
  } else if (node.type === 'mul') {
    const lp = toPoly(node.left);
    const rp = toPoly(node.right);
    for (const b of collectSideBugs(node.left)) {
      const comb = mulLinear(b.poly, rp);
      if (comb) addBug(comb, b.code, { ...b.meta, nested: true });
    }
    for (const b of collectSideBugs(node.right)) {
      const comb = mulLinear(lp, b.poly);
      if (comb) addBug(comb, b.code, { ...b.meta, nested: true });
    }
    let k = null;
    let inner = null;
    if (lp.a.isZero() && !rp.a.isZero() && (node.right.type === 'add' || node.right.type === 'sub')) {
      k = lp.b;
      inner = node.right;
    } else if (rp.a.isZero() && !lp.a.isZero() && (node.left.type === 'add' || node.left.type === 'sub')) {
      k = rp.b;
      inner = node.left;
    }
    if (k) addDistributionBugs(addBug, k, inner);
  } else if (node.type === 'div') {
    const lp = toPoly(node.left);
    const rp = toPoly(node.right);
    for (const b of collectSideBugs(node.left)) {
      if (rp.a.isZero() && !rp.b.isZero()) {
        addBug(scaleP(b.poly, ONE.div(rp.b)), b.code, { ...b.meta, nested: true });
      }
    }
    if ((node.left.type === 'add' || node.left.type === 'sub') && rp.a.isZero() && !rp.b.isZero()) {
      const pA = toPoly(node.left.left);
      const pB = toPoly(node.left.right);
      const inv = ONE.div(rp.b);
      const meta = { kind: 'div', factor: rp.b, innerText: astToText(node.left) };
      if (node.left.type === 'add') {
        addBug(addP(scaleP(pA, inv), pB), 'distribute_partial', { ...meta, missed: astToText(node.left.right) });
        addBug(addP(pA, scaleP(pB, inv)), 'distribute_partial', { ...meta, missed: astToText(node.left.left) });
      } else {
        addBug(subP(scaleP(pA, inv), pB), 'distribute_partial', { ...meta, missed: astToText(node.left.right) });
        addBug(subP(pA, scaleP(pB, inv)), 'distribute_partial', { ...meta, missed: astToText(node.left.left) });
      }
    }
  }
  return bugs;
}

/** Flatten a top-level sum/difference into signed additive leaves. */
function additiveLeaves(node, sign = 1, out = []) {
  if (node.type === 'add') {
    additiveLeaves(node.left, sign, out);
    additiveLeaves(node.right, sign, out);
  } else if (node.type === 'sub') {
    additiveLeaves(node.left, sign, out);
    additiveLeaves(node.right, -sign, out);
  } else {
    out.push({ node, sign });
  }
  return out;
}

function collectCombineBugs(node, sideName) {
  const rawLeaves = additiveLeaves(node);
  if (rawLeaves.length < 2) return [];
  const leaves = [];
  for (const l of rawLeaves) {
    const p = toPoly(l.node);
    const signed = l.sign === 1 ? p : negP(p);
    if (signed.a.isZero() && signed.b.isZero()) continue;
    leaves.push({
      poly: signed,
      text: `${l.sign === -1 ? '−' : ''}${astToText(l.node)}`
    });
  }
  if (leaves.length < 2) return [];
  if (leaves.some((l) => !(l.poly.a.isZero() || l.poly.b.isZero()))) return [];

  const xLeaves = leaves.filter((l) => !l.poly.a.isZero());
  const cLeaves = leaves.filter((l) => l.poly.a.isZero() && !l.poly.b.isZero());
  const sumX = xLeaves.reduce((acc, l) => acc.add(l.poly.a), ZERO);
  const sumC = cLeaves.reduce((acc, l) => acc.add(l.poly.b), ZERO);
  const meta = {
    side: sideName,
    prevSideText: astToText(node),
    xTerms: xLeaves.map((l) => l.text),
    constants: cLeaves.map((l) => l.text),
    xSum: sumX,
    cSum: sumC
  };
  const bugs = [];
  const add = (poly, code) => bugs.push({ poly, code, meta });

  if (xLeaves.length >= 1 && cLeaves.length >= 1) {
    add({ a: sumX.add(sumC), b: ZERO }, 'combine_unlike');
  }
  if (xLeaves.length >= 2) {
    // Dropping a term with no partner is only a "combining" slip when there were
    // several x-terms to combine. With one x-term the same line is caught by the
    // move-one-side rules instead.
    if (cLeaves.length >= 1) {
      add({ a: sumX, b: ZERO }, 'combine_dropped');
      add({ a: ZERO, b: sumC }, 'combine_dropped');
    }
    const absSum = xLeaves.reduce((acc, l) => acc.add(l.poly.a.abs()), ZERO);
    if (!absSum.equals(sumX)) add({ a: absSum, b: sumC }, 'combine_like_error');
    if (xLeaves.length === 2) {
      const product = xLeaves[0].poly.a.mul(xLeaves[1].poly.a);
      if (!product.equals(sumX)) add({ a: product, b: sumC }, 'combine_like_error');
    }
  }
  return bugs;
}

function collectDenominators(node, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (node.type === 'div') {
    const rp = toPoly(node.right);
    if (rp.a.isZero() && !rp.b.isZero() && !rp.b.abs().equals(ONE)) out.push(rp.b.abs());
  }
  if (node.left) collectDenominators(node.left, out);
  if (node.right) collectDenominators(node.right, out);
  if (node.inner) collectDenominators(node.inner, out);
  if (node.base) collectDenominators(node.base, out);
  return out;
}

/** Is the current side a "nice" scalar multiple of the previous side (2x, x/2, -x)? */
function niceScaleFactor(prev, curr) {
  if (prev.a.isZero() && prev.b.isZero()) return null;
  let k;
  if (!prev.a.isZero()) {
    k = curr.a.div(prev.a);
    if (!curr.b.equals(prev.b.mul(k))) return null;
  } else {
    k = curr.b.div(prev.b);
  }
  if (k.equals(ONE) || k.n === 0) return null;
  if (k.d === 1 && Math.abs(k.n) <= 12) return k;
  if (Math.abs(k.n) === 1 && k.d >= 2 && k.d <= 12) return k;
  return null;
}

/* ------------------------------------------------------------------ */
/* Candidate generation on the full equation                           */
/* ------------------------------------------------------------------ */

function buildCandidates(prevEq, currEq, problem) {
  const prevL = toPoly(prevEq.lhs);
  const prevR = toPoly(prevEq.rhs);
  const prevSig = signatureFromPolys(prevL, prevR);
  const candidates = [];

  const push = (code, L, R, meta = {}) => {
    const sig = signatureFromPolys(L, R);
    if (sig === prevSig) return;
    candidates.push({ code, L, R, meta, sig });
  };

  // 1. Distribution, division, and combining bugs on each side.
  for (const b of collectSideBugs(prevEq.lhs)) {
    push(b.code, b.poly, prevR, { ...b.meta, side: 'left' });
  }
  for (const b of collectSideBugs(prevEq.rhs)) {
    push(b.code, prevL, b.poly, { ...b.meta, side: 'right' });
  }
  for (const b of collectCombineBugs(prevEq.lhs, 'left')) push(b.code, b.poly, prevR, b.meta);
  for (const b of collectCombineBugs(prevEq.rhs, 'right')) push(b.code, prevL, b.poly, b.meta);

  // 2. Moving terms across the equals sign.
  if (!prevL.b.isZero()) {
    push('move_term_sign', { a: prevL.a, b: ZERO }, { a: prevR.a, b: prevR.b.add(prevL.b) }, {
      how: 'constant', term: prevL.b, from: 'left', conceptId: 'two-step'
    });
    push('one_side_only', { a: prevL.a, b: ZERO }, prevR, {
      op: 'subtract', side: 'left', what: fmtSigned(prevL.b), conceptId: 'inverse-ops'
    });
  }
  if (!prevR.b.isZero()) {
    push('move_term_sign', { a: prevL.a, b: prevL.b.add(prevR.b) }, { a: prevR.a, b: ZERO }, {
      how: 'constant', term: prevR.b, from: 'right', conceptId: 'two-step'
    });
    push('one_side_only', prevL, { a: prevR.a, b: ZERO }, {
      op: 'subtract', side: 'right', what: fmtSigned(prevR.b), conceptId: 'inverse-ops'
    });
  }
  if (!prevR.a.isZero()) {
    push('move_term_sign', { a: prevL.a.add(prevR.a), b: prevL.b }, { a: ZERO, b: prevR.b }, {
      how: 'x', term: prevR.a, from: 'right', conceptId: 'variables-both-sides'
    });
    push('one_side_only', { a: prevL.a.sub(prevR.a), b: prevL.b }, prevR, {
      op: 'subtract', side: 'left', what: fmtSigned(prevR.a) + 'x', conceptId: 'variables-both-sides'
    });
  }
  if (!prevL.a.isZero() && !prevR.a.isZero()) {
    push('move_term_sign', { a: ZERO, b: prevL.b }, { a: prevR.a.add(prevL.a), b: prevR.b }, {
      how: 'x', term: prevL.a, from: 'left', conceptId: 'variables-both-sides'
    });
    push('one_side_only', prevL, { a: prevR.a.sub(prevL.a), b: prevR.b }, {
      op: 'subtract', side: 'right', what: fmtSigned(prevL.a) + 'x', conceptId: 'variables-both-sides'
    });
  }
  // The classic: move x to one side correctly, but keep the constant's sign.
  if (!prevR.a.isZero() && !prevL.b.isZero()) {
    push('move_term_sign', { a: prevL.a.sub(prevR.a), b: ZERO }, { a: ZERO, b: prevR.b.add(prevL.b) }, {
      how: 'constant', term: prevL.b, from: 'left', conceptId: 'variables-both-sides', combined: true
    });
  }
  if (!prevL.a.isZero() && !prevR.a.isZero() && !prevR.b.isZero()) {
    push('move_term_sign', { a: ZERO, b: prevL.b.add(prevR.b) }, { a: prevR.a.sub(prevL.a), b: ZERO }, {
      how: 'constant', term: prevR.b, from: 'right', conceptId: 'variables-both-sides', combined: true
    });
  }

  // 3. Also: the same move, but done to one side only when the other side is the x side.
  // (Covered above for the common L/R cases.)

  // 4. Undoing multiplication: a*x = c.
  if (!prevL.a.isZero() && prevL.b.isZero() && prevR.a.isZero()) {
    const a = prevL.a;
    const c = prevR.b;
    const fractional = a.d > 1;
    if (!a.equals(ONE)) {
      const conceptId = fractional ? 'fractions' : 'two-step';
      const iso = (v) => [{ a: ONE, b: ZERO }, { a: ZERO, b: v }];
      push('wrong_inverse', ...iso(c.mul(a)), { a, c, how: 'multiplied', conceptId });
      push('wrong_inverse', ...iso(c.add(a)), { a, c, how: 'added', conceptId });
      push('wrong_inverse', ...iso(c.sub(a)), { a, c, how: 'subtracted', conceptId });
      if (!c.isZero()) push('wrong_inverse', ...iso(a.div(c)), { a, c, how: 'flipped', conceptId });
      if (!a.equals(ONE.neg())) push('forgot_divide', ...iso(c), { a, c, how: 'left_undivided', conceptId });
    }
  }

  // 5. Clearing a fraction: multiply only one side by the denominator.
  if (prevEq.lhs.type === 'div' || prevEq.rhs.type === 'div') {
    const dens = new Set();
    collectDenominators(prevEq.lhs, []).forEach((d) => dens.add(d));
    collectDenominators(prevEq.rhs, []).forEach((d) => dens.add(d));
    for (const d of dens) {
      push('one_side_only', scaleP(prevL, d), prevR, {
        op: 'multiply', side: 'left', what: fmt(d), conceptId: 'fractions'
      });
      push('one_side_only', prevL, scaleP(prevR, d), {
        op: 'multiply', side: 'right', what: fmt(d), conceptId: 'fractions'
      });
    }
  }

  // 6. Current line is a scalar multiple of one side only (divide/multiply/negate one side).
  const kL = niceScaleFactor(prevL, toPoly(currEq.lhs));
  if (kL && polyEquals(toPoly(currEq.rhs), prevR)) {
    const op = kL.d === 1 ? 'multiply' : 'divide';
    const what = kL.d === 1 ? fmt(kL.abs()) : String(kL.d);
    push('one_side_only', toPoly(currEq.lhs), prevR, {
      op, side: 'left', what, signFlip: kL.n < 0 && kL.d === 1 && kL.abs().equals(ONE), conceptId: 'inverse-ops'
    });
  }
  const kR = niceScaleFactor(prevR, toPoly(currEq.rhs));
  if (kR && polyEquals(toPoly(currEq.lhs), prevL)) {
    const op = kR.d === 1 ? 'multiply' : 'divide';
    const what = kR.d === 1 ? fmt(kR.abs()) : String(kR.d);
    push('one_side_only', prevL, toPoly(currEq.rhs), {
      op, side: 'right', what, signFlip: kR.n < 0 && kR.d === 1 && kR.abs().equals(ONE), conceptId: 'inverse-ops'
    });
  }

  return candidates;
}

/* ------------------------------------------------------------------ */
/* Message builders                                                    */
/* ------------------------------------------------------------------ */

function mulExample(factor) {
  if (factor && factor.n < 0) {
    return 'Example with different numbers: −3(x − 4) = −3·x + (−3)·(−4) = −3x + 12.';
  }
  return 'Example with different numbers: 3(x + 4) = 3·x + 3·4 = 3x + 12.';
}

function buildMessage(code, meta, prevEq, currEq, problem) {
  const prevText = prevEq.text;
  const currText = currEq.text;
  const fallbackConcept = problem.concepts?.[0] || 'inverse-ops';

  switch (code) {
    case 'distribute_partial': {
      const factor = fmt(meta.factor);
      const inner = meta.innerText;
      if (meta.kind === 'div') {
        return {
          code,
          title: 'A divisor skipped a term',
          conceptId: 'distribution',
          whatChanged: `Your line changed ${prevText} into ${currText}. When ${inner} is divided by ${factor}, every term in the numerator is divided by ${factor}. One term was left out.`,
          question: `If you split (${inner})/${factor} into separate fractions, what would the two fractions be?`,
          hints: [
            'Point at each term in the numerator. Divide every one of them by the denominator.',
            `A fraction bar acts like parentheses: (${inner})/${factor} means the whole numerator is divided by ${factor}.`,
            'Example with different numbers: (x + 4)/2 = x/2 + 4/2 = x/2 + 2.'
          ]
        };
      }
      return {
        code,
        title: MISCONCEPTION_INFO[code].title,
        conceptId: 'distribution',
        whatChanged: `In ${prevText}, the factor ${factor} multiplies every term in (${inner}). Your line ${currText} shows one product but not the other. The term ${meta.missed} still has to be multiplied by ${factor}.`,
        question: `What is ${factor} times each term inside (${inner})?`,
        hints: [
          'Point at each term inside the parentheses. Multiply every one by the factor outside.',
          `Draw two arrows from ${factor}: one to each term in (${inner}).`,
          mulExample(meta.factor)
        ]
      };
    }

    case 'distribute_sign': {
      const factor = fmt(meta.factor);
      const inner = meta.innerText;
      return {
        code,
        title: MISCONCEPTION_INFO[code].title,
        conceptId: 'distribution',
        whatChanged: meta.lostNegative
          ? `Your line changed ${prevText} into ${currText}. The negative factor ${factor} did not reach every term in (${inner}): a sign got lost.`
          : `Your line changed ${prevText} into ${currText}. The factor ${factor} reached both terms in (${inner}), but one product has the wrong sign.`,
        question: `When you multiply ${factor} by the second term inside (${inner}), what sign should that product have?`,
        hints: [
          'Find the sign of each product separately before you combine anything.',
          'A negative times a negative is positive. A negative times a positive is negative.',
          mulExample(meta.factor)
        ]
      };
    }

    case 'move_term_sign': {
      const termText = meta.how === 'x' ? `${fmt(meta.term)}x` : fmt(meta.term);
      const from = meta.from === 'left' ? 'left' : 'right';
      const other = from === 'left' ? 'right' : 'left';
      const shown = meta.term.n > 0 ? `+${fmt(meta.term)}` : fmt(meta.term);
      return {
        code,
        title: MISCONCEPTION_INFO[code].title,
        conceptId: meta.conceptId || fallbackConcept,
        whatChanged: `Between ${prevText} and ${currText}, ${meta.how === 'x' ? `${fmt(meta.term)}x` : shown} crossed from the ${from} side to the ${other} side and kept the same sign. Moving a term across the equals sign is the same as subtracting it from both sides, so its sign flips.`,
        question: `If you subtract ${meta.how === 'x' ? termText : shown} from both sides, what sign does it have on the ${other} side?`,
        hints: [
          'Think of the equals sign as a balance. Whatever you do to one side, do to the other.',
          `To move ${meta.how === 'x' ? termText : shown}, subtract it from both sides. Then check its sign.`,
          'Example with different numbers: x + 2 = 9 → subtract 2 from both sides → x = 9 − 2 = 7.'
        ]
      };
    }

    case 'one_side_only': {
      const side = meta.side === 'right' ? 'right' : 'left';
      const other = side === 'right' ? 'left' : 'right';
      const sidePrev = astToText(prevEq[side === 'left' ? 'lhs' : 'rhs']);
      const sideCurr = astToText(currEq[side === 'left' ? 'lhs' : 'rhs']);
      const otherText = astToText(currEq[other === 'left' ? 'lhs' : 'rhs']);
      let whatChanged;
      let question;
      let hint2;
      if (meta.signFlip) {
        whatChanged = `Your line flipped the sign of the ${side} side (${sidePrev} became ${sideCurr}), but the ${other} side stayed ${otherText}. An equation stays balanced only when you change both sides in the same way.`;
        question = `If you multiply the ${side} side by −1, what must happen to the ${other} side?`;
        hint2 = `Multiply both sides by −1, or move the negative sign across the equals sign.`;
      } else if (meta.op === 'multiply' || meta.op === 'divide') {
        whatChanged = `Your line ${meta.op === 'multiply' ? 'multiplied' : 'divided'} the ${side} side by ${meta.what} (${sidePrev} became ${sideCurr}), but the ${other} side stayed ${otherText}. An equation stays balanced only when the same operation happens to both sides.`;
        question = `What must you also ${meta.op === 'multiply' ? 'multiply' : 'divide'} the ${other} side by?`;
        hint2 = `${meta.op === 'multiply' ? 'Multiply' : 'Divide'} both sides by ${meta.what}.`;
      } else {
        whatChanged = `Your line changed the ${side} side from ${sidePrev} to ${sideCurr}, but the ${other} side stayed ${otherText}. An equation stays balanced only when the same operation happens to both sides.`;
        question = `What did you do to the ${side} side, and how would you write that same operation on the ${other} side?`;
        hint2 = 'Whatever you do on one side, do the exact same thing on the other side.';
      }
      return {
        code,
        title: MISCONCEPTION_INFO[code].title,
        conceptId: meta.conceptId || 'inverse-ops',
        whatChanged,
        question,
        hints: [
          'Think of the equals sign as a balance. One side cannot change alone.',
          hint2,
          'Example with different numbers: x + 2 = 9 → subtract 2 from both sides → x = 7.'
        ]
      };
    }

    case 'wrong_inverse': {
      const aText = fmt(meta.a);
      const cText = fmt(meta.c);
      const fractional = meta.a.d > 1;
      let whatChanged;
      let question;
      let hints;
      if (meta.how === 'flipped') {
        whatChanged = `You had ${prevText} and wrote ${currText}. The coefficient and the constant swapped places. Divide the right side by ${aText}; do not divide ${aText} by the constant.`;
        question = `In ${prevText}, the ${aText} is multiplying x. What operation undoes that, and which value gets divided?`;
        hints = [
          'Undo multiplication with division.',
          `Divide both sides by ${aText}.`,
          `Example with different numbers: 5x = 20 → divide both sides by 5 → x = 4.`
        ];
      } else if (meta.how === 'multiplied') {
        whatChanged = fractional
          ? `You had ${prevText} and wrote ${currText}. Dividing ${cText} by ${aText} repeats the division that is already in ${prevText}.`
          : `You had ${prevText} and wrote ${currText}. Multiplying ${cText} by ${aText} does not undo multiplication by ${aText}.`;
        question = fractional
          ? `The equation ${prevText} already divides x by ${meta.a.d}. Which operation undoes division by ${meta.a.d}?`
          : `Which operation undoes multiplying x by ${aText}?`;
        hints = fractional
          ? [
              'Multiplication and division undo each other.',
              `Multiply both sides by ${meta.a.d}.`,
              'Example with different numbers: x/4 = 3 → multiply both sides by 4 → x = 12.'
            ]
          : [
              'Multiplication and division undo each other.',
              `Divide both sides by ${aText}.`,
              `Example with different numbers: 4x = 20 → divide both sides by 4 → x = 5.`
            ];
      } else {
        const word = meta.how === 'added' ? 'Adding' : 'Subtracting';
        whatChanged = `You had ${prevText} and wrote ${currText}. ${word} ${aText} undoes an addition or subtraction, not multiplication by ${aText}.`;
        question = `Which operation undoes multiplying x by ${aText}?`;
        hints = [
          'Multiplication and division undo each other.',
          `Divide both sides by ${aText}.`,
          `Example with different numbers: 4x = 20 → divide both sides by 4 → x = 5.`
        ];
      }
      return {
        code,
        title: MISCONCEPTION_INFO[code].title,
        conceptId: meta.conceptId || 'two-step',
        whatChanged,
        question,
        hints
      };
    }

    case 'forgot_divide': {
      const fractional = meta.a.d > 1;
      if (meta.a.equals(ONE.neg())) {
        return {
          code,
          title: 'The negative sign disappeared',
          conceptId: 'inverse-ops',
          whatChanged: `You had ${prevText} and wrote ${currText}. The negative sign in front of x cannot simply disappear.`,
          question: 'If you divide both sides by −1, what sign does x get?',
          hints: [
            'Dividing by −1 changes the sign of every term.',
            'Divide both sides by −1.',
            'Example with different numbers: −x = 6 → multiply both sides by −1 → x = −6.'
          ]
        };
      }
      const body = fractional
        ? `You had ${prevText} and wrote ${currText}. The denominator ${meta.a.d} disappeared from the left side, but the right side stayed ${fmt(meta.c)}.`
        : `You had ${prevText} and wrote ${currText}. The ${fmt(meta.a)} in front of x disappeared, but the right side stayed ${fmt(meta.c)}.`;
      return {
        code,
        title: MISCONCEPTION_INFO[code].title,
        conceptId: meta.conceptId || 'two-step',
        whatChanged: `${body} Both sides must be divided by the same number.`,
        question: fractional
          ? `What is the right side after you multiply both sides by ${meta.a.d}?`
          : `What does the right side become when you divide it by ${fmt(meta.a)}?`,
        hints: [
          'Do the same thing to both sides.',
          fractional ? `Multiply both sides by ${meta.a.d}.` : `Divide both sides by ${fmt(meta.a)}.`,
          fractional
            ? 'Example with different numbers: x/4 = 3 → multiply both sides by 4 → x = 12.'
            : 'Example with different numbers: 5x = 20 → divide both sides by 5 → x = 4.'
        ]
      };
    }

    case 'combine_unlike': {
      const xTerm = meta.xTerms[0] || 'the x-term';
      const constant = meta.constants[0] || 'the constant';
      return {
        code,
        title: MISCONCEPTION_INFO[code].title,
        conceptId: 'like-terms',
        whatChanged: `On the ${meta.side}, your line changed ${meta.prevSideText} to ${astToText(currEq[meta.side === 'left' ? 'lhs' : 'rhs'])}. ${xTerm} and ${constant} are not like terms, so they cannot be merged into one term.`,
        question: `What makes two terms “like terms”? Do ${xTerm} and ${constant} qualify?`,
        hints: [
          'Like terms have exactly the same variable part.',
          'A constant has no x. It stays separate from an x-term. Combine only the terms that match.',
          'Example with different numbers: 2x + 5 stays 2x + 5, but 2x + 5x = 7x.'
        ]
      };
    }

    case 'combine_like_error': {
      const terms = meta.xTerms.length ? meta.xTerms.join(' and ') : 'the x-terms';
      return {
        code,
        title: MISCONCEPTION_INFO[code].title,
        conceptId: 'like-terms',
        whatChanged: `On the ${meta.side}, ${meta.prevSideText} became ${astToText(currEq[meta.side === 'left' ? 'lhs' : 'rhs'])}. The x-terms were combined, but the coefficient is not right yet.`,
        question: `Look at ${terms}. What do you get when you add their coefficients with the signs shown?`,
        hints: [
          'Add or subtract the coefficients of the x-terms. Keep the x.',
          'Watch the sign in front of each x-term before you combine.',
          'Example with different numbers: 6x − 2x = (6 − 2)x = 4x.'
        ]
      };
    }

    case 'combine_dropped': {
      return {
        code,
        title: MISCONCEPTION_INFO[code].title,
        conceptId: 'like-terms',
        whatChanged: `On the ${meta.side}, ${meta.prevSideText} became ${astToText(currEq[meta.side === 'left' ? 'lhs' : 'rhs'])}. A term from the line above is missing, and nothing on the other side changed to account for it.`,
        question: `Which term in ${meta.prevSideText} has no like term to combine with? What should happen to it?`,
        hints: [
          'Only like terms can be combined. Everything else stays in the expression.',
          'A constant with no partner stays as a constant. An x-term with no partner stays as an x-term.',
          'Example with different numbers: 4x + 7 − x = 3x + 7. The 7 stays.'
        ]
      };
    }

    default:
      return {
        code: 'not_equivalent',
        title: MISCONCEPTION_INFO.not_equivalent.title,
        conceptId: fallbackConcept,
        whatChanged: `Your line ${currText} does not have the same solution as ${prevText}.`,
        question: 'Pick one side and check it one step at a time. Which term changed in a way you did not expect?',
        hints: [
          'Compare the new line with the line above, term by term.',
          'Work on one side at a time. Simplify it before you move anything.',
          'Example with different numbers: 3(x + 2) + 4 = 3x + 6 + 4 = 3x + 10.'
        ]
      };
  }
}

function buildFallback(prevEq, currEq, problem) {
  const prevL = toPoly(prevEq.lhs);
  const prevR = toPoly(prevEq.rhs);
  const currL = toPoly(currEq.lhs);
  const currR = toPoly(currEq.rhs);
  const lChanged = !polyEquals(prevL, currL);
  const rChanged = !polyEquals(prevR, currR);
  const conceptId = problem.concepts?.[0] || 'inverse-ops';
  const prevText = prevEq.text;
  const currText = currEq.text;
  const leftPrev = astToText(prevEq.lhs);
  const leftCurr = astToText(currEq.lhs);
  const rightPrev = astToText(prevEq.rhs);
  const rightCurr = astToText(currEq.rhs);

  if (lChanged !== rChanged) {
    const side = lChanged ? 'left' : 'right';
    const changedPrev = lChanged ? leftPrev : rightPrev;
    const changedCurr = lChanged ? leftCurr : rightCurr;
    const sameText = lChanged ? rightCurr : leftCurr;
    const samePolyPrev = lChanged ? prevL : prevR;
    const samePolyCurr = lChanged ? currL : currR;
    const xSame = prevL.a.equals(currL.a) && prevR.a.equals(currR.a);
    const cSame = prevL.b.equals(currL.b) && prevR.b.equals(currR.b);
    let question;
    if (xSame && !cSame) {
      question = 'The x-terms did not change, only a constant did. Recheck the arithmetic on the constant terms. What should it be?';
    } else if (cSame && !xSame) {
      question = 'The constants did not change, only an x-term did. Recheck the arithmetic on the x-terms. What should it be?';
    } else {
      question = `What operation did you do to the ${side} side? Check that you did it correctly and did the same thing to the other side.`;
    }
    return {
      code: 'not_equivalent',
      title: MISCONCEPTION_INFO.not_equivalent.title,
      conceptId,
      whatChanged: `${prevText} became ${currText}, but the two equations do not have the same solution. Only the ${side} side changed: ${changedPrev} became ${changedCurr}, while the other side stayed ${sameText}.`,
      question,
      hints: [
        'Compare the new line with the line above, term by term.',
        'Work on one side at a time. Simplify it first, then check the arithmetic.',
        'Example with different numbers: 3(x + 2) + 4 = 3x + 6 + 4 = 3x + 10.'
      ]
    };
  }

  return {
    code: 'not_equivalent',
    title: MISCONCEPTION_INFO.not_equivalent.title,
    conceptId,
    whatChanged: `${prevText} became ${currText}, but the two equations do not have the same solution. Both sides changed: the left side went from ${leftPrev} to ${leftCurr}, and the right side went from ${rightPrev} to ${rightCurr}.`,
    question: 'Check each side one term at a time. Which change on which side made the two equations different?',
    hints: [
      'Compare the new line with the line above, term by term.',
      'Simplify one side before you move anything. Then do the same operation to both sides.',
      'Example with different numbers: 2(x + 4) = 2x + 8.'
    ]
  };
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

export function noopDiagnosis() {
  return {
    code: 'noop',
    title: MISCONCEPTION_INFO.noop.title,
    conceptId: 'inverse-ops',
    whatChanged: 'This line is exactly the same as the line above.',
    question: 'What is one operation you can do to both sides of the equation?',
    hints: [
      'Look for a term you can remove from one side, or a factor you can undo.',
      'Try undoing an addition or subtraction first.',
      'Example with different numbers: 4x + 3 = 11 → subtract 3 from both sides → 4x = 8.'
    ]
  };
}

/**
 * Diagnose a non-equivalent step.
 * @returns diagnosis object with code, title, conceptId, whatChanged, question, hints
 */
export function diagnoseStep({ prevEq, currEq, problem }) {
  const currL = toPoly(currEq.lhs);
  const currR = toPoly(currEq.rhs);
  const currSig = signatureFromPolys(currL, currR);
  const candidates = buildCandidates(prevEq, currEq, problem);
  const matching = candidates.filter((c) => c.sig === currSig);
  if (matching.length > 0) {
    // Several buggy lines can share a solution by coincidence. Prefer the one
    // whose left and right sides literally equal the student's line; otherwise
    // keep the priority order of the misconception library.
    const chosen =
      matching.find((c) => polyEquals(c.L, currL) && polyEquals(c.R, currR)) || matching[0];
    return buildMessage(chosen.code, chosen.meta, prevEq, currEq, problem);
  }
  return buildFallback(prevEq, currEq, problem);
}
