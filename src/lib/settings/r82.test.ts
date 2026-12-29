import { describe, expect, it } from 'vitest';
import { deleteReady } from './delete';
import { settingsGroups } from './rows';

describe('apagar a conta', () => {
  it('só acende com tudo preenchido e a palavra certa', () => {
    expect(deleteReady('', 'APAGAR', 'APAGAR')).toBe(false);
    expect(deleteReady('x', '', 'APAGAR')).toBe(false);
    expect(deleteReady('x', 'apaga', 'APAGAR')).toBe(false);
    expect(deleteReady('x', 'apagar', 'APAGAR')).toBe(true);
    expect(deleteReady('x', ' DELETE ', 'DELETE')).toBe(true);
  });
});

describe('O que os outros veem', () => {
  it('aparece em Privacidade só com perfil na comunidade', () => {
    const a = { admin: false, pro: true, coach: false, student: false };
    expect(settingsGroups(a, { privacyPage: true }).find((g) => g.key === 'privacy')?.rows).toEqual(['privacy', 'data']);
    expect(settingsGroups(a).find((g) => g.key === 'privacy')?.rows).toEqual(['data']);
  });
});
