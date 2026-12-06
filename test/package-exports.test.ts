import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SUBPATHS } from '../tsup.config';

interface ConditionalEntry {
  import: { types: string; default: string };
  require: { types: string; default: string };
}

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
  exports: Record<string, ConditionalEntry | string>;
  dependencies?: Record<string, string>;
  engines?: { node?: string };
};

const expectedEntry = (base: string): ConditionalEntry => ({
  import: { types: `./dist/${base}.d.ts`, default: `./dist/${base}.js` },
  require: { types: `./dist/${base}.d.cts`, default: `./dist/${base}.cjs` },
});

describe('package.json', () => {
  it('declares exactly the root, the 8 subpaths of PLAN §3.1 and package.json', () => {
    expect(Object.keys(pkg.exports).sort()).toEqual(
      ['.', './package.json', ...SUBPATHS.map((name) => `./${name}`)].sort(),
    );
  });

  it('maps every subpath to the ESM, CJS and type files emitted by tsup', () => {
    expect(pkg.exports['.']).toEqual(expectedEntry('index'));
    for (const name of SUBPATHS) {
      expect(pkg.exports[`./${name}`]).toEqual(expectedEntry(`${name}/index`));
    }
  });

  it('has a source entry file for every subpath', () => {
    for (const name of SUBPATHS) {
      expect(existsSync(new URL(`../src/${name}/index.ts`, import.meta.url))).toBe(true);
    }
  });

  it('has zero runtime dependencies and supports Node >= 18', () => {
    expect(pkg.dependencies ?? {}).toEqual({});
    expect(pkg.engines?.node).toBe('>=18');
  });
});

const loaders: Record<string, () => Promise<unknown>> = {
  index: () => import('../src/index'),
  rut: () => import('../src/rut/index'),
  holidays: () => import('../src/holidays/index'),
  'business-days': () => import('../src/business-days/index'),
  money: () => import('../src/money/index'),
  indicators: () => import('../src/indicators/index'),
  geo: () => import('../src/geo/index'),
  phone: () => import('../src/phone/index'),
  plates: () => import('../src/plates/index'),
};

describe('source modules', () => {
  it('has a loader for the root and every subpath', () => {
    expect(Object.keys(loaders).sort()).toEqual(['index', ...SUBPATHS].sort());
  });

  it.each(Object.keys(loaders))('%s loads without throwing', async (name) => {
    await expect(loaders[name]!()).resolves.toBeTypeOf('object');
  });
});
