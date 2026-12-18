import 'server-only';
import { db } from '@/lib/db';
import { parseKgToGrams } from '@/lib/weight';
import { GOAL_RATES, WEIGHT_LIMITS, type GoalDirection } from './weight';

/**
 * Grava a meta de peso escolhida na anamnese ou nas novidades da versão (o peso já foi gravado antes). Começa no
 * último peso. Ritmo: com coach é dele (mesma direcção mantém o que o coach pôs; direcção nova fica por definir);
 * sem coach, um dos `GOAL_RATES` escolhido pela pessoa. Devolve a chave do erro, ou null.
 */
export async function applyBodyGoal(userId: string, input: { goal: GoalDirection; targetKg?: string | null; rate?: number | null }): Promise<string | null> {
  const { goal } = input;
  let targetGrams: number | null = null;
  if (input.targetKg?.trim() && goal !== 'MAINTAIN') {
    try {
      targetGrams = parseKgToGrams(input.targetKg);
    } catch {
      return 'body.errors.weight';
    }
    if (targetGrams === null || targetGrams < WEIGHT_LIMITS.minGrams || targetGrams > WEIGHT_LIMITS.maxGrams) return 'body.errors.weight';
  }
  const [last, current, coach] = await Promise.all([
    db.bodyWeightEntry.findFirst({ where: { userId }, orderBy: { date: 'desc' }, select: { grams: true } }),
    db.bodyGoal.findUnique({ where: { userId }, select: { direction: true, weeklyRateGrams: true } }),
    db.coachLink.findFirst({ where: { studentId: userId, status: 'ACTIVE', consentAt: { not: null } }, select: { id: true } }),
  ]);
  if (!last) return 'coach.anamnesis.body.errors.goalNeedsWeight';
  let rate: number | null;
  if (goal === 'MAINTAIN') rate = 0;
  else if (coach) rate = current?.direction === goal ? current.weeklyRateGrams : null;
  else {
    const rates: readonly number[] = GOAL_RATES[goal];
    if (input.rate == null || !rates.includes(input.rate)) return 'body.errors.goal';
    rate = input.rate;
  }
  if (current?.direction === goal) {
    // Mesma direcção: mantém o arranque; muda o alvo (e o ritmo, se for a própria pessoa a escolhê-lo).
    await db.bodyGoal.update({ where: { userId }, data: { targetGrams, weeklyRateGrams: rate } });
  } else {
    const g = { direction: goal, weeklyRateGrams: rate, targetGrams, startGrams: last.grams, startedAt: new Date() };
    await db.bodyGoal.upsert({ where: { userId }, create: { userId, ...g }, update: g });
  }
  return null;
}
