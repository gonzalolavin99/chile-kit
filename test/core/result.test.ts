import { describe, expect, expectTypeOf, it } from 'vitest';
import { err, ok, type Result } from '../../src/core/result';

describe('Result helpers', () => {
  it('builds success and failure values', () => {
    expect(ok(5)).toEqual({ ok: true, value: 5 });
    expect(err('X', 'msg')).toEqual({ ok: false, error: 'X', message: 'msg' });
  });

  it('narrows by the ok flag', () => {
    const r = ok(1) as Result<number, 'A' | 'B'>;
    if (r.ok) {
      expectTypeOf(r.value).toEqualTypeOf<number>();
    } else {
      expectTypeOf(r.error).toEqualTypeOf<'A' | 'B'>();
    }
  });
});
