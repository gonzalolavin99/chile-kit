/**
 * Typed outcome of an operation that can fail on user input.
 * Validators return a `Result` instead of throwing (docs/PLAN.md §3.1.5).
 *
 * @example
 * const r: Result<number, 'EMPTY'> = ok(1);
 */
export type Result<T, E extends string> =
  { ok: true; value: T } | { ok: false; error: E; message: string };

/**
 * Builds a successful `Result`.
 *
 * @example
 * ok(5); // { ok: true, value: 5 }
 */
export function ok<T>(value: T): { ok: true; value: T } {
  return { ok: true, value };
}

/**
 * Builds a failed `Result` with a stable error code and an English message.
 *
 * @example
 * err('INVALID_DAY', 'Day does not exist in that month');
 */
export function err<E extends string>(
  error: E,
  message: string,
): { ok: false; error: E; message: string } {
  return { ok: false, error, message };
}
