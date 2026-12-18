// Smoke test of the packed package from an ESM project (docs/PLAN.md §8, CK-19).
// scripts/smoke-package.mjs copies this file next to an unpacked chile-utils and runs it.
import assert from 'node:assert/strict';
import * as root from 'chile-utils';
import { formatRut } from 'chile-utils/rut';
import { getHolidays } from 'chile-utils/holidays';
import { addBusinessDays } from 'chile-utils/business-days';
import { formatCLP } from 'chile-utils/money';
import { getUtm } from 'chile-utils/indicators';
import { getRegion } from 'chile-utils/geo';
import { normalizePhone } from 'chile-utils/phone';
import { plateType } from 'chile-utils/plates';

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
console.log('ESM consumer OK');
