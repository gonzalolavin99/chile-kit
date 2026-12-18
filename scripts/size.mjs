// Bundle-size budgets (docs/PLAN.md §7, CK-19).
//
// Bundles each built ESM entry the way an app bundler would (esbuild, minified,
// tree-shaken), gzips the result at level 9 and compares it with its budget.
// Uses esbuild, which the build already installs through tsup, so this adds no
// dependency. Run after `npm run build`. Exits 1 when any entry is over budget.
import { existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';

// Budgets in bytes of min+gzip (1 kB = 1000 bytes). See PLAN §5.10 for why
// holidays, business-days and the root are above the 3 kB target.
const BUDGETS = {
  '.': 20_000,
  rut: 3_000,
  holidays: 7_000,
  'business-days': 8_000,
  money: 3_000,
  indicators: 3_000,
  geo: 15_000,
  phone: 3_000,
  plates: 3_000,
};

function entryFile(name) {
  return name === '.' ? 'dist/index.js' : `dist/${name}/index.js`;
}

async function measure(file) {
  const result = await build({
    entryPoints: [file],
    bundle: true,
    minify: true,
    format: 'esm',
    platform: 'neutral',
    write: false,
    logLevel: 'silent',
  });
  const code = result.outputFiles[0].contents;
  return { min: code.length, gzip: gzipSync(code, { level: 9 }).length };
}

const kb = (bytes) => `${(bytes / 1000).toFixed(2)} kB`;

let failed = 0;
const rows = [];
for (const [name, budget] of Object.entries(BUDGETS)) {
  const file = entryFile(name);
  if (!existsSync(file)) {
    console.error(`Missing ${file}. Run "npm run build" first.`);
    process.exit(1);
  }
  const { min, gzip } = await measure(file);
  const ok = gzip <= budget;
  if (!ok) failed += 1;
  rows.push([
    name === '.' ? 'chile-utils' : `chile-utils/${name}`,
    kb(min),
    kb(gzip),
    kb(budget),
    ok ? 'ok' : 'OVER',
  ]);
}

const header = ['entry', 'min', 'min+gzip', 'budget', ''];
const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)));
const line = (cells) =>
  cells
    .map((c, i) => c.padEnd(widths[i]))
    .join('  ')
    .trimEnd();
console.log(line(header));
for (const row of rows) console.log(line(row));

if (failed > 0) {
  console.error(`\n${failed} entr${failed === 1 ? 'y is' : 'ies are'} over budget.`);
  process.exit(1);
}
console.log('\nAll entries within budget.');
