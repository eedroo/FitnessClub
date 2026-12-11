import { describe, expect, it } from 'vitest';
import { activeManualGrant, activeProSources, grantActive, type GrantRow } from './pro';

const now = new Date('2026-12-11T12:00:00Z');
const past = new Date('2026-12-01T00:00:00Z');
const future = new Date('2027-01-01T00:00:00Z');
const g = (over: Partial<GrantRow>): GrantRow => ({ source: 'MANUAL', startsAt: past, endsAt: null, revokedAt: null, ...over });

describe('direitos Pro com quatro fontes', () => {
  it('liberação manual sem fim dá Pro; com fim no passado ou revogada não', () => {
    expect(grantActive(g({}), now)).toBe(true);
    expect(grantActive(g({ endsAt: past }), now)).toBe(false);
    expect(grantActive(g({ revokedAt: past }), now)).toBe(false);
    expect(grantActive(g({ startsAt: future }), now)).toBe(false);
  });
  it('vínculo ativo dá Pro; ao terminar, o Pro do vínculo termina logo', () => {
    expect(activeProSources([], true, now)).toEqual(['COACH_LINK']);
    expect(activeProSources([], false, now)).toEqual([]);
    // Uma linha COACH_LINK antiga não conta: só o vínculo ativo.
    expect(activeProSources([g({ source: 'COACH_LINK' })], false, now)).toEqual([]);
  });
  it('junta fontes sem repetir', () => {
    expect(activeProSources([g({}), g({}), g({ source: 'FOUNDER' }), g({ source: 'SUBSCRIPTION', endsAt: future })], true, now)).toEqual([
      'SUBSCRIPTION',
      'COACH_LINK',
      'FOUNDER',
      'MANUAL',
    ]);
  });
  it('activeManualGrant encontra a liberação em vigor', () => {
    expect(activeManualGrant([g({ endsAt: past }), g({ note: 'x' } as Partial<GrantRow>)], now)).not.toBeNull();
    expect(activeManualGrant([g({ source: 'FOUNDER' })], now)).toBeNull();
  });
});
