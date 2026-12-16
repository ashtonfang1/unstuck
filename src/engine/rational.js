/**
 * Exact rational arithmetic. All math correctness in Unstuck uses these values,
 * never floating-point comparisons.
 */

function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

function checkInt(n, label) {
  if (!Number.isFinite(n) || !Number.isInteger(n)) {
    throw new Error(`${label} must be a finite integer (got ${n}).`);
  }
  if (Math.abs(n) > Number.MAX_SAFE_INTEGER / 4) {
    throw new Error('That number is too large for this activity.');
  }
}

export class Frac {
  constructor(n, d = 1) {
    checkInt(n, 'Numerator');
    checkInt(d, 'Denominator');
    if (d === 0) throw new Error('Division by zero');
    if (d < 0) {
      n = -n;
      d = -d;
    }
    const g = gcd(n, d);
    this.n = n / g;
    this.d = d / g;
  }

  static fromInt(v) {
    return new Frac(v, 1);
  }

  /** Convert a decimal string such as "1.25" into an exact fraction. */
  static fromDecimal(raw) {
    const s = String(raw).trim();
    if (!/^-?\d+(\.\d+)?$/.test(s)) throw new Error(`Not a number: ${raw}`);
    const neg = s.startsWith('-');
    const body = neg ? s.slice(1) : s;
    const [whole, part = ''] = body.split('.');
    const denom = 10 ** part.length;
    const numer = parseInt(whole + part, 10);
    return new Frac(neg ? -numer : numer, denom);
  }

  add(o) {
    return new Frac(this.n * o.d + o.n * this.d, this.d * o.d);
  }

  sub(o) {
    return new Frac(this.n * o.d - o.n * this.d, this.d * o.d);
  }

  mul(o) {
    return new Frac(this.n * o.n, this.d * o.d);
  }

  div(o) {
    if (o.n === 0) throw new Error('Division by zero');
    return new Frac(this.n * o.d, this.d * o.n);
  }

  neg() {
    return new Frac(-this.n, this.d);
  }

  abs() {
    return new Frac(Math.abs(this.n), this.d);
  }

  pow(exp) {
    if (!Number.isInteger(exp)) throw new Error('Exponent must be an integer');
    if (exp === 0) return new Frac(1, 1);
    if (exp < 0) {
      if (this.n === 0) throw new Error('Division by zero');
      return new Frac(this.d, this.n).pow(-exp);
    }
    let result = new Frac(1, 1);
    for (let i = 0; i < exp; i++) result = result.mul(this);
    return result;
  }

  isZero() {
    return this.n === 0;
  }

  isOne() {
    return this.n === 1 && this.d === 1;
  }

  equals(o) {
    return this.n === o.n && this.d === o.d;
  }

  toNumber() {
    return this.n / this.d;
  }

  toString() {
    return this.d === 1 ? String(this.n) : `${this.n}/${this.d}`;
  }

  /** Human display: proper fractions, unicode minus. */
  toDisplay() {
    const bare = this.d === 1 ? String(this.n) : `${this.n}/${this.d}`;
    return bare.replace('-', '−');
  }
}

export const ZERO = new Frac(0, 1);
export const ONE = new Frac(1, 1);
export const NEG_ONE = new Frac(-1, 1);

export function makeFrac(n, d = 1) {
  return new Frac(n, d);
}

export function isFracFrac(v) {
  return v instanceof Frac;
}
