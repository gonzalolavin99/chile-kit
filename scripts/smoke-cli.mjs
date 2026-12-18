// Smoke tests of the built `chile-utils` binary (docs/PLAN.md §5.9, CK-18).
// Run after `npm run build`: spawns `node dist/cli.js` and checks output and exit codes.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const bin = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
if (!existsSync(bin)) {
  console.error('dist/cli.js is missing: run npm run build first');
  process.exit(1);
}

const cases = [
  { args: ['rut', '12345678'], code: 0, stdout: '12.345.678-5\n' },
  { args: ['rut', '--validate', '12.345.678-5'], code: 0, stdout: 'valid 12.345.678-5\n' },
  { args: ['rut', '--validate', '12.345.678-4'], code: 1, stderr: /BAD_DV/ },
  { args: ['holidays', '2027', '--region', 'RM'], code: 0, stdout: /^2027-01-01 {2}Año Nuevo$/m },
  { args: ['holidays', '1999'], code: 1, stderr: /YEAR_OUT_OF_RANGE/ },
  { args: ['business-days', 'add', '2026-12-20', '10'], code: 0, stdout: '2027-01-05\n' },
  { args: ['business-days', 'is', '2026-12-25', '--json'], code: 0, stdout: 'false\n' },
  {
    args: ['uf', '--uf9', '39000.12', '--ipc', '0.004', '--month', '2027-01'],
    code: 0,
    stdout: /^2027-01-10 {2}\d+\.\d{2}$/m,
  },
  { args: ['nope'], code: 2, stderr: /Unknown command/ },
  { args: ['--version'], code: 0, stdout: /^\d+\.\d+\.\d+\n$/ },
];

const failures = [];
for (const c of cases) {
  const r = spawnSync(process.execPath, [bin, ...c.args], { encoding: 'utf8' });
  const label = `chile-utils ${c.args.join(' ')}`;
  const match = (want, got) => (want instanceof RegExp ? want.test(got) : want === got);
  if (r.status !== c.code) failures.push(`${label}: exit ${r.status}, expected ${c.code}`);
  if (c.stdout !== undefined && !match(c.stdout, r.stdout))
    failures.push(`${label}: stdout ${JSON.stringify(r.stdout)}`);
  if (c.stderr !== undefined && !match(c.stderr, r.stderr))
    failures.push(`${label}: stderr ${JSON.stringify(r.stderr)}`);
}

if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log(`CLI smoke OK: ${cases.length} cases on dist/cli.js`);
