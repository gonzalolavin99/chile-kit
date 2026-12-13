import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = join(__dirname, '../../src/core');

describe('src/core has no JS date object or Intl', () => {
  const files = readdirSync(dir).filter((f) => f.endsWith('.ts'));

  it('finds the core sources', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files)('%s avoids the forbidden words', (file) => {
    const text = readFileSync(join(dir, file), 'utf8');
    expect(text).not.toMatch(/\bDate\b/);
    expect(text).not.toMatch(/\bIntl\b/);
  });
});
