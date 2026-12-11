import { z } from 'zod';

/** Secção de saúde da anamnese (só para o coach; nunca para a IA). Puro. */
const text = z
  .string()
  .trim()
  .max(1000)
  .optional()
  .nullable()
  .transform((v) => v || null);

export const anamnesisHealthSchema = z.object({
  injuries: text,
  limitations: text,
  conditions: text,
  clearance: z.enum(['YES', 'NO', 'UNKNOWN']).nullable(),
  notes: text,
});

export type AnamnesisHealth = z.output<typeof anamnesisHealthSchema>;

export type AnamnesisState = 'missing' | 'requested' | 'done';

/** Estado para o aluno e para o coach: por responder, pedido de atualização ou respondida. */
export function anamnesisState(a: { completedAt: Date | null; updateRequestedAt: Date | null } | null | undefined): AnamnesisState {
  if (!a?.completedAt) return 'missing';
  if (a.updateRequestedAt && a.updateRequestedAt > a.completedAt) return 'requested';
  return 'done';
}

/** Há alguma coisa de saúde a destacar na ficha? */
export function healthFlags(a: AnamnesisHealth | null | undefined): boolean {
  return !!a && (!!a.injuries || !!a.limitations || !!a.conditions || a.clearance === 'NO' || a.clearance === 'UNKNOWN');
}
