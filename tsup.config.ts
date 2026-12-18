import { defineConfig } from 'tsup';

/** Subpath modules published as `chile-utils/<name>` (docs/PLAN.md §3.1). Keep in sync with `exports` in package.json. */
export const SUBPATHS = [
  'rut',
  'holidays',
  'business-days',
  'money',
  'indicators',
  'geo',
  'phone',
  'plates',
] as const;

export default defineConfig([
  {
    entry: {
      index: 'src/index.ts',
      ...Object.fromEntries(SUBPATHS.map((name) => [`${name}/index`, `src/${name}/index.ts`])),
    },
    format: ['esm', 'cjs'],
    dts: true,
    target: 'es2020',
    platform: 'neutral',
    splitting: false,
    sourcemap: false,
    clean: true,
    treeshake: true,
  },
  {
    // The `chile-utils` binary (docs/PLAN.md §5.9): one self-contained ESM file for Node.
    entry: { cli: 'cli/main.ts' },
    format: ['esm'],
    target: 'node22',
    platform: 'node',
    banner: { js: '#!/usr/bin/env node' },
    splitting: false,
    sourcemap: false,
    clean: false,
    treeshake: true,
  },
]);
