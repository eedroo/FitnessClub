import { describe, expect, it } from 'vitest';
import { anamnesisHealthSchema, anamnesisState, healthFlags } from './anamnesis';

const d = (s: string) => new Date(s);

describe('anamnese', () => {
  it('estado: por responder, pedido de atualização, respondida', () => {
    expect(anamnesisState(null)).toBe('missing');
    expect(anamnesisState({ completedAt: null, updateRequestedAt: null })).toBe('missing');
    expect(anamnesisState({ completedAt: d('2026-12-01'), updateRequestedAt: null })).toBe('done');
    expect(anamnesisState({ completedAt: d('2026-12-01'), updateRequestedAt: d('2026-12-05') })).toBe('requested');
    expect(anamnesisState({ completedAt: d('2026-12-06'), updateRequestedAt: d('2026-12-05') })).toBe('done');
  });
  it('limpa textos vazios e destaca saúde', () => {
    const h = anamnesisHealthSchema.parse({ injuries: '  ', limitations: 'Ombro direito', conditions: null, clearance: 'YES', notes: '' });
    expect(h.injuries).toBeNull();
    expect(healthFlags(h)).toBe(true);
    expect(healthFlags(anamnesisHealthSchema.parse({ clearance: 'YES' }))).toBe(false);
    expect(healthFlags(anamnesisHealthSchema.parse({ clearance: 'UNKNOWN' }))).toBe(true);
  });
});
