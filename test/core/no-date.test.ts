import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = join(__dirname, '../../src/core');

// today.ts is the single, documented exception: chileToday turns an instant into a day (CK-03).
const EXCEPTION = 'today.ts';

describe('src/core has no JS date object or Intl', () => {
  const files = readdirSync(dir).filter((f) => f.endsWith('.ts') && f !== EXCEPTION);

  it('finds the core sources', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files)('%s avoids the forbidden words', (file) => {
    const text = readFileSync(join(dir, file), 'utf8');
    expect(text).not.toMatch(/\bDate\b/);
    expect(text).not.toMatch(/\bIntl\b/);
  });

  it('keeps the exception free of calendar arithmetic', () => {
    const text = readFileSync(join(dir, EXCEPTION), 'utf8');
    expect(text).not.toMatch(/get(UTC)?(FullYear|Month|Date|Day|Hours)\(|setDate|toISOString/);
  });
});
