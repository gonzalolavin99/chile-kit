// Verifies that every entry of the package.json "exports" map resolves after `tsup`,
// through ESM import and CJS require, using package self-reference ("chile-utils/<subpath>").
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const require = createRequire(import.meta.url);
const failures = [];

for (const [key, target] of Object.entries(pkg.exports)) {
  if (key === './package.json') continue;
  const specifier = key === '.' ? pkg.name : `${pkg.name}/${key.slice(2)}`;
  for (const file of [
    target.import.types,
    target.import.default,
    target.require.types,
    target.require.default,
  ]) {
    if (!existsSync(new URL(`../${file}`, import.meta.url)))
      failures.push(`${specifier}: missing ${file}`);
  }
  try {
    await import(specifier);
  } catch (error) {
    failures.push(`${specifier}: ESM import failed (${error.message})`);
  }
  try {
    require(specifier);
  } catch (error) {
    failures.push(`${specifier}: CJS require failed (${error.message})`);
  }
}

if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log(`exports OK: ${Object.keys(pkg.exports).length - 1} entries (ESM + CJS + types)`);
