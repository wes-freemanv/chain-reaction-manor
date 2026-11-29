// ESLint flat config. The src/sim/ block enforces the determinism rules in docs/tech.md.
import eslint from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

// Math functions whose results are not guaranteed to be bit-identical across JS engines.
// (Rapier determinism guide: "transcendental functions ... are not cross-platform deterministic".)
// Math.sqrt, abs, floor, min, max, round, imul, fround stay allowed: they are exactly specified.
const NONDETERMINISTIC_MATH = [
  'random',
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'atan2',
  'sinh',
  'cosh',
  'tanh',
  'asinh',
  'acosh',
  'atanh',
  'exp',
  'expm1',
  'log',
  'log1p',
  'log2',
  'log10',
  'pow',
  'cbrt',
  'hypot',
];

export default defineConfig(
  { ignores: ['dist/', 'node_modules/', 'output/'] },
  eslint.configs.recommended,
  tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    files: ['scripts/**', 'tests/**', '*.config.js'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    files: ['src/sim/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        ...NONDETERMINISTIC_MATH.map((property) => ({
          object: 'Math',
          property,
          message: `Math.${property} is not deterministic across platforms. Use the seeded PRNG (src/sim/prng.ts) or the angle table (src/sim/angles.ts).`,
        })),
        {
          object: 'crypto',
          property: 'getRandomValues',
          message: 'No ambient randomness in sim/.',
        },
        { object: 'crypto', property: 'randomUUID', message: 'No ambient randomness in sim/.' },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'Date', message: 'No wall-clock time in sim/. Use the step counter.' },
        { name: 'performance', message: 'No wall-clock time in sim/. Use the step counter.' },
        {
          name: 'requestAnimationFrame',
          message: 'sim/ is stepped by the caller, never by the display.',
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "BinaryExpression[operator='**'], AssignmentExpression[operator='**=']",
          message: 'The ** operator is Math.pow, which is not deterministic across platforms.',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['three', 'three/*'],
              message: 'sim/ must never import three (tech.md rule 1).',
            },
            {
              group: ['**/render/**', '**/ui/**', '**/audio/**', '**/input/**'],
              message: 'sim/ must not depend on presentation code.',
            },
          ],
        },
      ],
    },
  },
  prettier,
);
