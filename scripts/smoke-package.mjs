// Packs chile-utils as npm would publish it, installs the tarball by hand into a
// temporary node_modules and runs one ESM and one CommonJS consumer against it
// (docs/PLAN.md §8, CK-19). Catches a broken "exports" map, a file missing from
// "files" and a build that only works from inside the repo. No network.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const work = mkdtempSync(join(tmpdir(), 'chile-utils-smoke-'));

try {
  execFileSync('npm', ['pack', '--silent', '--pack-destination', work], {
    cwd: root,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  const tarball = readdirSync(work).find((f) => f.endsWith('.tgz'));
  if (tarball === undefined) throw new Error('npm pack produced no tarball');

  const target = join(work, 'node_modules', 'chile-utils');
  mkdirSync(target, { recursive: true });
  execFileSync('tar', ['-xzf', join(work, tarball), '-C', target, '--strip-components=1']);

  const consumers = ['consumer.mjs', 'consumer.cjs'];
  for (const file of consumers) {
    copyFileSync(join(root, 'test', 'smoke', file), join(work, file));
    execFileSync(process.execPath, [file], { cwd: work, stdio: 'inherit' });
  }

  const bin = execFileSync(
    process.execPath,
    [join(target, 'dist', 'cli.js'), 'rut', '12345678-5'],
    { encoding: 'utf8' },
  ).trim();
  if (bin !== '12.345.678-5') throw new Error(`packed CLI printed ${JSON.stringify(bin)}`);
  console.log('Packed CLI OK');
} finally {
  rmSync(work, { recursive: true, force: true });
}
