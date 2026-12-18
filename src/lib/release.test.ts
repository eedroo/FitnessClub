import { describe, expect, it } from 'vitest';
import { CURRENT_RELEASE, releasePending } from './release';

describe('releasePending', () => {
  it('mostra até ver a versão atual', () => {
    expect(releasePending(null)).toBe(true);
    expect(releasePending('1.0')).toBe(true);
    expect(releasePending(CURRENT_RELEASE)).toBe(false);
  });
});
