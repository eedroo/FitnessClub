import { describe, expect, it } from 'vitest';
import { featureRequestSchema, requestBlock, REQUESTS_PER_DAY } from './requests';

describe('pedir funcionalidade', () => {
  it('categoria válida e texto com conteúdo', () => {
    expect(featureRequestSchema.safeParse({ category: 'COACH', text: 'Exportar o programa em PDF' }).success).toBe(true);
    expect(featureRequestSchema.safeParse({ category: 'NUTRITION', text: 'Plano de dieta completo' }).success).toBe(false);
    expect(featureRequestSchema.safeParse({ category: 'OTHER', text: '   curto  ' }).success).toBe(false);
  });
  it('limite diário por pessoa', () => {
    expect(requestBlock(REQUESTS_PER_DAY - 1)).toBeNull();
    expect(requestBlock(REQUESTS_PER_DAY)).toBe('limit');
  });
});
