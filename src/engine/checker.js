/**
 * Step checker: validates one line of a student's algebra solution against the
 * line above it, using exact rational polynomial equivalence.
 */
import { Frac } from './rational.js';
import {
  MathInputError,
  OutOfScopeError,
  parseEquation,
  prettify,
  toPoly,
  polyEquals,
  equationSignature,
  isolatedValue,
  astToText
} from './parser.js';
import { diagnoseStep, noopDiagnosis } from './diagnose.js';

function answerToFrac(answer) {
  if (answer instanceof Frac) return answer;
  return Frac.fromDecimal(String(answer));
}

function hasParenDistribution(node) {
  if (!node || typeof node !== 'object') return false;
  if (node.type === 'mul') {
    const l = toPoly(node.left);
    const r = toPoly(node.right);
    const lConst = l.a.isZero();
    const rConst = r.a.isZero();
    if ((lConst && !rConst && (node.right.type === 'add' || node.right.type === 'sub')) ||
        (rConst && !lConst && (node.left.type === 'add' || node.left.type === 'sub'))) {
      return true;
    }
  }
  return Boolean(
    (node.left && hasParenDistribution(node.left)) ||
      (node.right && hasParenDistribution(node.right)) ||
      (node.inner && hasParenDistribution(node.inner))
  );
}

function hasDivDistribution(node) {
  if (!node || typeof node !== 'object') return false;
  if (node.type === 'div' && node.left && (node.left.type === 'add' || node.left.type === 'sub')) return true;
  return Boolean(
    (node.left && hasDivDistribution(node.left)) ||
      (node.right && hasDivDistribution(node.right)) ||
      (node.inner && hasDivDistribution(node.inner))
  );
}

function hasAnyDivision(node) {
  if (!node || typeof node !== 'object') return false;
  if (node.type === 'div') return true;
  return Boolean(
    (node.left && hasAnyDivision(node.left)) ||
      (node.right && hasAnyDivision(node.right)) ||
      (node.inner && hasAnyDivision(node.inner))
  );
}

function countAdditiveLeaves(node) {
  if (!node || typeof node !== 'object') return 0;
  if (node.type === 'add' || node.type === 'sub') {
    return countAdditiveLeaves(node.left) + countAdditiveLeaves(node.right);
  }
  return 1;
}

function describeTransform(prevEq, currEq) {
  const prevL = toPoly(prevEq.lhs);
  const prevR = toPoly(prevEq.rhs);
  const currL = toPoly(currEq.lhs);
  const currR = toPoly(currEq.rhs);
  const lSame = polyEquals(prevL, currL);
  const rSame = polyEquals(prevR, currR);

  if (isolatedValue(currEq) !== null) return 'Isolated x.';
  const clearedFraction =
    (hasDivDistribution(prevEq.lhs) && !hasDivDistribution(currEq.lhs)) ||
    (hasDivDistribution(prevEq.rhs) && !hasDivDistribution(currEq.rhs));
  if (clearedFraction) {
    const stillDividing = hasAnyDivision(currEq.lhs) || hasAnyDivision(currEq.rhs);
    return stillDividing ? 'Split the fraction.' : 'Cleared the fraction.';
  }
  const expanded =
    (hasParenDistribution(prevEq.lhs) && !hasParenDistribution(currEq.lhs)) ||
    (hasParenDistribution(prevEq.rhs) && !hasParenDistribution(currEq.rhs));
  if (expanded) return 'Expanded the parentheses.';
  const combined =
    lSame &&
    rSame &&
    (countAdditiveLeaves(prevEq.lhs) > countAdditiveLeaves(currEq.lhs) ||
      countAdditiveLeaves(prevEq.rhs) > countAdditiveLeaves(currEq.rhs));
  if (combined) return 'Combined like terms.';
  if (polyEquals(prevL, currR) && polyEquals(prevR, currL)) return 'Flipped the equation.';
  if (!lSame && !rSame) return 'Applied the same operation to both sides.';
  if (!lSame) return 'Simplified the left side.';
  if (!rSame) return 'Simplified the right side.';
  return 'Wrote an equivalent equation.';
}

function prevLineText(problem, prevText) {
  return prevText || problem.equation;
}

/**
 * Check the next line a student types.
 *
 * @param {object} problem  curriculum problem { id, equation, answer, concepts, ... }
 * @param {string|null} prevText  last accepted line (defaults to the problem's given equation)
 * @param {string} inputText  the line the student typed
 * @returns {object} result with status: 'valid' | 'solved' | 'invalid' | 'syntax' | 'out-of-scope'
 */
export function checkStep(problem, prevText, inputText) {
  const currText = prettify(inputText ?? '');
  const prevRaw = prevLineText(problem, prevText);

  let prevEq;
  try {
    prevEq = parseEquation(prevRaw);
  } catch (err) {
    return {
      status: 'syntax',
      error: { message: `The previous line could not be read (${err.message}).` },
      currentText: currText
    };
  }

  let currEq;
  try {
    currEq = parseEquation(inputText ?? '');
  } catch (err) {
    if (err instanceof MathInputError) {
      return { status: 'syntax', error: { message: err.message }, currentText: currText };
    }
    throw err;
  }

  if (!currText) {
    return { status: 'syntax', error: { message: 'Type the next line of your solution first.' }, currentText: '' };
  }

  let prevSig;
  let currSig;
  try {
    prevSig = equationSignature(prevEq);
    currSig = equationSignature(currEq);
  } catch (err) {
    if (err instanceof OutOfScopeError) {
      return { status: 'out-of-scope', error: { message: err.message }, currentText: currText };
    }
    if (err instanceof MathInputError) {
      return { status: 'syntax', error: { message: err.message }, currentText: currText };
    }
    throw err;
  }

  if (currEq.text === prevEq.text) {
    return { status: 'invalid', currentText: currText, diagnosis: noopDiagnosis(problem) };
  }

  let iso = null;
  try {
    iso = isolatedValue(currEq);
  } catch {
    iso = null;
  }
  const answer = answerToFrac(problem.answer);

  if (iso !== null && iso.equals(answer)) {
    return {
      status: 'solved',
      currentText: currText,
      value: iso,
      transformNote: describeTransform(prevEq, currEq)
    };
  }

  if (currSig === prevSig) {
    if (iso !== null) {
      // A wrong isolated value (for example x = 6 when x = 5). Let diagnosis describe it.
      const diagnosis = diagnoseStep({ prevEq, currEq, problem });
      if (diagnosis.code === 'not_equivalent') {
        diagnosis.whatChanged = `Your final line gives x = ${iso.toDisplay()}, but ${currText} does not have the same solution as the line above. Check the step where x became alone.`;
        diagnosis.question = 'Substitute your value back into the line above. What do both sides equal?';
      }
      return { status: 'invalid', currentText: currText, diagnosis };
    }
    return {
      status: 'valid',
      currentText: currText,
      transformNote: describeTransform(prevEq, currEq)
    };
  }

  // An isolated line with the wrong value is still diagnosed like any other slip.
  const diagnosis = diagnoseStep({ prevEq, currEq, problem });
  if (iso !== null && diagnosis.code === 'not_equivalent') {
    diagnosis.whatChanged = `Your final line gives x = ${iso.toDisplay()}, but ${currText} does not have the same solution as the line above. Check the step where x became alone.`;
    diagnosis.question = 'Substitute your value back into the line above. What do both sides equal?';
  }
  return { status: 'invalid', currentText: currText, diagnosis };
}

export { answerToFrac, astToText };
