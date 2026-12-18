import 'server-only';
import { db } from '@/lib/db';
import { SET_LIMITS } from './session';

/**
 * «Registei o peso de um halter»: dobra a carga das séries antigas de um exercício com dois halteres (regra da soma,
 * ver `load.ts`). Só na conta da pessoa e **uma vez por exercício** (marca em AppSetting, criada na mesma transação:
 * dois toques não dobram duas vezes). Séries sem carga ficam como estão; nada passa do limite de carga.
 */
const key = (userId: string, exerciseId: string) => `load-doubled:${userId}:${exerciseId}`;

export async function loadDoubled(userId: string, exerciseId: string): Promise<boolean> {
  return !!(await db.appSetting.findUnique({ where: { key: key(userId, exerciseId) }, select: { key: true } }));
}

export async function doubleLoadHistory(userId: string, exerciseId: string): Promise<number | 'already'> {
  const before = new Date();
  try {
    return await db.$transaction(async (tx) => {
      await tx.appSetting.create({ data: { key: key(userId, exerciseId), value: { at: before.toISOString() } } });
      const where = { userId, exerciseId, weightGrams: { not: null }, completedAt: { lte: before } };
      const { count } = await tx.sessionSet.updateMany({ where, data: { weightGrams: { multiply: 2 } } });
      await tx.sessionSet.updateMany({ where: { ...where, weightGrams: { gt: SET_LIMITS.weightMaxGrams } }, data: { weightGrams: SET_LIMITS.weightMaxGrams } });
      await tx.appSetting.update({ where: { key: key(userId, exerciseId) }, data: { value: { at: before.toISOString(), sets: count } } });
      return count;
    });
  } catch (e) {
    if ((e as { code?: string }).code === 'P2002') return 'already';
    throw e;
  }
}
