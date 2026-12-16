/**
 * Math input layer: forgiving tokenizer, recursive-descent parser, and conversion
 * of linear expressions to exact polynomial form { a, b } meaning a*x + b.
 */
import { Frac, ZERO, ONE } from './rational.js';

export class MathInputError extends Error {
  constructor(message) {
    super(message);
    this.name = 'MathInputError';
  }
}

export class OutOfScopeError extends Error {
  constructor(message) {
    super(message);
    this.name = 'OutOfScopeError';
  }
}

/** Turn friendly unicode operators into ASCII before parsing. */
export function normalizeMath(text) {
  return String(text)
    .replace(/[−–—－]/g, '-')
    .replace(/[×·⋅∙]/g, '*')
    .replace(/[÷⁄∕]/g, '/')
    .replace(/[（]/g, '(')
    .replace(/[）]/g, ')')
    .replace(/\*\*/g, '^')
    .replace(/\s+/g, '');
}

/**
 * Pretty display form: unicode minus and multiplication dot, spaced binary
 * operators around an equals sign. Parsing still works on the result.
 */
export function prettify(input) {
  const s = normalizeMath(input);
  if (!s) return '';
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '*') {
      out += '·';
    } else if (c === '-' || c === '+') {
      const compact = out.replace(/\s+/g, '');
      const prev = compact.slice(-1);
      const unary = prev === '' || '+-*/^=(−·'.includes(prev);
      if (unary) {
        out += c === '-' ? '−' : '+';
      } else {
        out += c === '-' ? ' − ' : ' + ';
      }
    } else if (c === '=') {
      out += ' = ';
    } else {
      out += c;
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

function tokenize(src) {
  const tokens = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\d/.test(c) || (c === '.' && /\d/.test(src[i + 1] || ''))) {
      let j = i;
      while (j < src.length && /[\d.]/.test(src[j])) j++;
      const raw = src.slice(i, j);
      if ((raw.match(/\./g) || []).length > 1) {
        throw new MathInputError(`I can't read “${raw}” as a number. Use one decimal point at most.`);
      }
      tokens.push({ type: 'num', value: raw });
      i = j;
      continue;
    }
    if (/[a-zA-Z]/.test(c)) {
      if (c !== 'x' && c !== 'X') {
        throw new MathInputError(`I only use the variable x. I can't read “${c}”.`);
      }
      tokens.push({ type: 'var', value: 'x' });
      i++;
      continue;
    }
    if ('+-*/^()'.includes(c)) {
      tokens.push({ type: 'op', value: c });
      i++;
      continue;
    }
    if (c === '=') {
      tokens.push({ type: 'eq', value: '=' });
      i++;
      continue;
    }
    throw new MathInputError(`I can't read the character “${c}”. Use numbers, x, + − × ÷ and parentheses.`);
  }
  return tokens;
}

class Parser {
  constructor(tokens) {
    this.tokens = tokens;
    this.pos = 0;
  }

  peek() {
    return this.tokens[this.pos];
  }

  next() {
    return this.tokens[this.pos++];
  }

  parseExpr() {
    let node = this.parseTerm();
    for (;;) {
      const tk = this.peek();
      if (tk && tk.type === 'op' && (tk.value === '+' || tk.value === '-')) {
        this.next();
        const right = this.parseTerm();
        node = { type: tk.value === '+' ? 'add' : 'sub', left: node, right };
      } else {
        break;
      }
    }
    return node;
  }

  parseTerm() {
    let node = this.parseUnary();
    for (;;) {
      const tk = this.peek();
      if (!tk) break;
      if (tk.type === 'op' && (tk.value === '*' || tk.value === '/')) {
        this.next();
        const right = this.parseUnary();
        node = { type: tk.value === '*' ? 'mul' : 'div', left: node, right };
      } else if (tk.type === 'num' || tk.type === 'var' || (tk.type === 'op' && tk.value === '(')) {
        // Implicit multiplication: 2x, 3(x + 1), (x + 1)(x + 2)
        const right = this.parseUnary();
        node = { type: 'mul', left: node, right };
      } else {
        break;
      }
    }
    return node;
  }

  parseUnary() {
    const tk = this.peek();
    if (tk && tk.type === 'op' && (tk.value === '+' || tk.value === '-')) {
      this.next();
      const inner = this.parseUnary();
      return tk.value === '-' ? { type: 'neg', inner } : inner;
    }
    return this.parsePower();
  }

  parsePower() {
    const base = this.parsePrimary();
    const tk = this.peek();
    if (tk && tk.type === 'op' && tk.value === '^') {
      this.next();
      const exp = this.parseUnary();
      return { type: 'pow', base, exp };
    }
    return base;
  }

  parsePrimary() {
    const tk = this.next();
    if (!tk) {
      throw new MathInputError('The expression ends too soon. Check for a missing number or parenthesis.');
    }
    if (tk.type === 'num') return { type: 'num', value: tk.value };
    if (tk.type === 'var') return { type: 'var', name: 'x' };
    if (tk.type === 'op' && tk.value === '(') {
      const inner = this.parseExpr();
      const close = this.next();
      if (!close || close.type !== 'op' || close.value !== ')') {
        throw new MathInputError('A parenthesis is not closed. Add the matching “)”.');
      }
      return inner;
    }
    if (tk.type === 'op' && tk.value === ')') {
      throw new MathInputError('There is an extra “)”. Remove it or add the matching “(”.');
    }
    if (tk.type === 'eq') {
      throw new MathInputError('Put = only between the two sides of the equation.');
    }
    throw new MathInputError(`I didn't expect “${tk.value}” there.`);
  }
}

function parseSide(src) {
  const tokens = tokenize(src);
  if (tokens.length === 0) throw new MathInputError('Both sides of the = sign need something. Try 2x = 8.');
  const parser = new Parser(tokens);
  const ast = parser.parseExpr();
  if (parser.pos < tokens.length) {
    throw new MathInputError(`I stopped reading at “${tokens[parser.pos].value}”. Check the operators and parentheses.`);
  }
  return ast;
}

/** Parse a full equation string such as "−2(x − 3) + 4x = 14". */
export function parseEquation(text) {
  const norm = normalizeMath(text);
  if (!norm) throw new MathInputError('Type an equation first, like 2x = 8.');
  const parts = norm.split('=');
  if (parts.length === 1) throw new MathInputError('Write both sides of the equation, with one = sign.');
  if (parts.length > 2) throw new MathInputError('Use only one = sign.');
  if (!parts[0] || !parts[1]) throw new MathInputError('Both sides of the = sign need something. Try 2x = 8.');
  const lhs = parseSide(parts[0]);
  const rhs = parseSide(parts[1]);
  return { text: prettify(text), norm, lhs, rhs };
}

const zeroPoly = () => ({ a: ZERO, b: ZERO });
const addP = (p, q) => ({ a: p.a.add(q.a), b: p.b.add(q.b) });
const subP = (p, q) => ({ a: p.a.sub(q.a), b: p.b.sub(q.b) });
const negP = (p) => ({ a: p.a.neg(), b: p.b.neg() });
const scaleP = (p, k) => ({ a: p.a.mul(k), b: p.b.mul(k) });

/** Convert an AST into a linear polynomial { a, b }. Throws for anything nonlinear. */
export function toPoly(node) {
  switch (node.type) {
    case 'num':
      return { a: ZERO, b: Frac.fromDecimal(node.value) };
    case 'var':
      return { a: ONE, b: ZERO };
    case 'neg':
      return negP(toPoly(node.inner));
    case 'add':
      return addP(toPoly(node.left), toPoly(node.right));
    case 'sub':
      return subP(toPoly(node.left), toPoly(node.right));
    case 'mul': {
      const l = toPoly(node.left);
      const r = toPoly(node.right);
      if (l.a.isZero()) return scaleP(r, l.b);
      if (r.a.isZero()) return scaleP(l, r.b);
      throw new OutOfScopeError('That would create an x² term. Unstuck practices linear equations.');
    }
    case 'div': {
      const l = toPoly(node.left);
      const r = toPoly(node.right);
      if (!r.a.isZero()) {
        throw new OutOfScopeError('Dividing by a term with x is outside this activity. Divide by a number only.');
      }
      if (r.b.isZero()) throw new MathInputError('Dividing by zero is undefined. Check the denominator.');
      return { a: l.a.div(r.b), b: l.b.div(r.b) };
    }
    case 'pow': {
      const base = toPoly(node.base);
      const exp = toPoly(node.exp);
      if (!exp.a.isZero() || !Number.isInteger(exp.b.toNumber())) {
        throw new OutOfScopeError('Use a whole-number exponent in this activity.');
      }
      const n = exp.b.toNumber();
      if (n < 0) throw new OutOfScopeError('Negative exponents are outside this activity.');
      if (n > 4) throw new OutOfScopeError('That exponent is too large for this activity.');
      if (!base.a.isZero()) {
        if (n === 0) return { a: ZERO, b: ONE };
        if (n === 1) return base;
        throw new OutOfScopeError('That would create an x² term. Unstuck practices linear equations.');
      }
      return { a: ZERO, b: base.b.pow(n) };
    }
    default:
      throw new MathInputError('I could not read that expression.');
  }
}

export function polyFromNode(node) {
  return toPoly(node);
}

export function polyEquals(p, q) {
  return p.a.equals(q.a) && p.b.equals(q.b);
}

/** LHS − RHS as a polynomial. */
export function equationDiff(eq) {
  return subP(toPoly(eq.lhs), toPoly(eq.rhs));
}

/**
 * Solution-set signature: unique x value, "all" (identity), or "none" (contradiction).
 * Two equations are equivalent exactly when their signatures match.
 */
export function equationSignature(eq) {
  const d = equationDiff(eq);
  if (d.a.isZero()) return d.b.isZero() ? 'all' : 'none';
  return `x=${d.b.neg().div(d.a).toString()}`;
}

export function isEquivalent(eqA, eqB) {
  return equationSignature(eqA) === equationSignature(eqB);
}

/** Solve a linear equation. Returns { kind: 'unique'|'all'|'none', value?: Frac }. */
export function solveEquation(equation) {
  const eq = typeof equation === 'string' ? parseEquation(equation) : equation;
  const d = equationDiff(eq);
  if (d.a.isZero()) return { kind: d.b.isZero() ? 'all' : 'none' };
  return { kind: 'unique', value: d.b.neg().div(d.a) };
}

/**
 * If the equation is written as "x = <constant>" or "<constant> = x", return the
 * constant. Otherwise return null.
 */
export function isolatedValue(eq) {
  const l = toPoly(eq.lhs);
  const r = toPoly(eq.rhs);
  if (eq.lhs.type === 'var' && r.a.isZero()) return r.b;
  if (eq.rhs.type === 'var' && l.a.isZero()) return l.b;
  return null;
}

/** Readable text from an AST, used in coach messages. */
export function astToText(node) {
  const wrap = (child, needs) => (needs ? `(${astToText(child)})` : astToText(child));
  switch (node.type) {
    case 'num':
      return node.value;
    case 'var':
      return 'x';
    case 'neg':
      return `−${node.inner.type === 'add' || node.inner.type === 'sub' ? wrap(node.inner, true) : astToText(node.inner)}`;
    case 'add':
      return `${astToText(node.left)} + ${astToText(node.right)}`;
    case 'sub':
      return `${astToText(node.left)} − ${astToText(node.right)}`;
    case 'mul': {
      const lNeeds = node.left.type === 'add' || node.left.type === 'sub';
      const rNeeds = node.right.type === 'add' || node.right.type === 'sub';
      return `${wrap(node.left, lNeeds)}${wrap(node.right, rNeeds)}`;
    }
    case 'div': {
      const lNeeds = node.left.type !== 'num' && node.left.type !== 'var';
      const rNeeds = node.right.type !== 'num' && node.right.type !== 'var';
      return `${wrap(node.left, lNeeds)}/${wrap(node.right, rNeeds)}`;
    }
    case 'pow':
      return `${wrap(node.base, node.base.type !== 'var' && node.base.type !== 'num')}^${astToText(node.exp)}`;
    default:
      return '';
  }
}

export { zeroPoly, addP, subP, negP, scaleP };
