// Smoke test of the packed package from a CommonJS project (docs/PLAN.md §8, CK-19).
// scripts/smoke-package.mjs copies this file next to an unpacked chile-kit and runs it.
const assert = require('node:assert/strict');
const root = require('chile-kit');
const { formatRut } = require('chile-kit/rut');
const { getHolidays } = require('chile-kit/holidays');
const { addBusinessDays } = require('chile-kit/business-days');
const { formatCLP } = require('chile-kit/money');
const { getUtm } = require('chile-kit/indicators');
const { getRegion } = require('chile-kit/geo');
const { normalizePhone } = require('chile-kit/phone');
const { plateType } = require('chile-kit/plates');

assert.equal(formatRut('123456785'), '12.345.678-5');
assert.equal(getHolidays(2026).value[0].date, '2026-01-01');
assert.equal(addBusinessDays('2026-12-20', 10).value, '2027-01-05');
assert.equal(formatCLP(1234567), '$1.234.567');
assert.equal(getUtm(2026, 12).value, 72802);
assert.equal(getRegion('13').ok, true);
assert.equal(normalizePhone('09 1234 5678').value, '+56912345678');
assert.equal(plateType('BBBB12'), 'vehicle');
assert.equal(root.formatRut('123456785'), formatRut('123456785'));
assert.equal(typeof root.getRegion, 'function');
console.log('CJS consumer OK');
