/**
 * Curriculum: concepts, prerequisite graph, problem bank, and micro-lessons.
 * All problems are one-variable linear equations with integer solutions.
 */

export const CONCEPTS = [
  {
    id: 'inverse-ops',
    name: 'Inverse operations',
    blurb: 'Undo an operation with its opposite, on both sides.',
    prereqs: []
  },
  {
    id: 'like-terms',
    name: 'Combining like terms',
    blurb: 'Merge terms with the same variable part and keep the rest.',
    prereqs: []
  },
  {
    id: 'distribution',
    name: 'Distributing',
    blurb: 'Multiply the factor outside by every term inside.',
    prereqs: []
  },
  {
    id: 'two-step',
    name: 'Two-step equations',
    blurb: 'Undo addition first, then undo multiplication.',
    prereqs: ['inverse-ops']
  },
  {
    id: 'variables-both-sides',
    name: 'Variables on both sides',
    blurb: 'Move x-terms to one side and constants to the other.',
    prereqs: ['two-step', 'like-terms']
  },
  {
    id: 'fractions',
    name: 'Fractions in equations',
    blurb: 'Clear a denominator by multiplying both sides.',
    prereqs: ['inverse-ops', 'two-step', 'distribution']
  }
];

export const CONCEPT_BY_ID = Object.fromEntries(CONCEPTS.map((c) => [c.id, c]));

export const MICRO_LESSONS = {
  'inverse-ops': {
    rule: 'Undo an operation with its inverse: subtraction undoes addition, and division undoes multiplication. Do it to both sides.',
    example: 'x + 7 = 12 → subtract 7 from both sides → x = 5.'
  },
  'like-terms': {
    rule: 'Like terms have the same variable part. Add their coefficients and keep the letter. Constants with no partner stay separate.',
    example: '8x − 3x = (8 − 3)x = 5x. A constant like + 4 stays as it is.'
  },
  distribution: {
    rule: 'Multiply the factor outside the parentheses by every term inside. Watch the sign of each product.',
    example: '−3(x − 4) = −3·x + (−3)·(−4) = −3x + 12.'
  },
  'two-step': {
    rule: 'Undo addition or subtraction first. Then undo multiplication or division. Both sides get the same operation.',
    example: '4x + 3 = 23 → subtract 3 from both sides → 4x = 20 → divide by 4 → x = 5.'
  },
  'variables-both-sides': {
    rule: 'Move the x-terms to one side and the constants to the other. Every term that crosses the equals sign flips its sign.',
    example: '6x − 2 = 4x + 8 → 2x − 2 = 8 → 2x = 10 → x = 5.'
  },
  fractions: {
    rule: 'Multiply both sides by the denominator to clear a fraction. Multiply every term on each side.',
    example: '(x + 1)/2 = 5 → x + 1 = 10 → x = 9.'
  }
};

export const PROBLEMS = [
  {
    id: 'two-step-warmup',
    title: 'Warm-up',
    equation: '3x + 4 = 19',
    answer: 5,
    concepts: ['inverse-ops', 'two-step'],
    difficulty: 1,
    tag: 'Two-step'
  },
  {
    id: 'distribute-pos',
    title: 'A positive factor',
    equation: '2(x + 3) = 14',
    answer: 4,
    concepts: ['distribution', 'two-step'],
    difficulty: 1,
    tag: 'Distribution'
  },
  {
    id: 'combine-first',
    title: 'Collect like terms first',
    equation: '7x - 3x + 5 = 25',
    answer: 5,
    concepts: ['like-terms', 'two-step'],
    difficulty: 2,
    tag: 'Like terms'
  },
  {
    id: 'negative-distribute',
    title: 'A negative factor',
    equation: '-2(x - 3) + 4x = 14',
    answer: 4,
    concepts: ['distribution', 'like-terms', 'two-step'],
    difficulty: 2,
    tag: 'Distribution + like terms'
  },
  {
    id: 'both-sides',
    title: 'Variables on both sides',
    equation: '5x - 4 = 3x + 10',
    answer: 7,
    concepts: ['variables-both-sides', 'inverse-ops', 'like-terms'],
    difficulty: 2,
    tag: 'Both sides'
  },
  {
    id: 'fractions',
    title: 'A fraction to undo',
    equation: '(x + 2)/3 = 4',
    answer: 10,
    concepts: ['fractions', 'two-step', 'distribution'],
    difficulty: 2,
    tag: 'Fractions'
  },
  {
    id: 'half-binomial',
    title: 'Half of a binomial',
    equation: '(6x - 8)/2 = 2x + 6',
    answer: 10,
    concepts: ['fractions', 'distribution', 'variables-both-sides'],
    difficulty: 3,
    tag: 'Fractions + both sides'
  },
  {
    id: 'distribute-both',
    title: 'Distribute on both sides',
    equation: '4(2x - 1) = 2(x + 7)',
    answer: 3,
    concepts: ['distribution', 'variables-both-sides', 'like-terms'],
    difficulty: 3,
    tag: 'Distribute twice'
  }
];

export const PROBLEM_BY_ID = Object.fromEntries(PROBLEMS.map((p) => [p.id, p]));

export function problemById(id) {
  return PROBLEM_BY_ID[id] || null;
}

export function conceptName(id) {
  return CONCEPT_BY_ID[id]?.name || id;
}
