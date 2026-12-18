'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { toDbDate, todayInTz } from '@/lib/dates';
import { parseKgToGrams } from '@/lib/weight';
import { WEIGHT_LIMITS } from '@/lib/body/weight';
import { anamnesisBodySchema, resolveBirthYear } from '@/lib/body/bmi';
import { applyBodyGoal } from '@/lib/body/goal-server';
import { CURRENT_RELEASE } from '@/lib/release';

export type ReleaseResult = { ok: true } | { ok: false; error: string };
const fail = (error = 'common.errors.generic'): ReleaseResult => ({ ok: false, error });

async function seen(userId: string): Promise<void> {
  await db.fitnessPrefs.upsert({ where: { userId }, create: { userId, releaseSeen: CURRENT_RELEASE }, update: { releaseSeen: CURRENT_RELEASE } });
}

/** «Agora não» (ou fechar): as novidades desta versão não voltam a aparecer. */
export async function markReleaseSeen(): Promise<ReleaseResult> {
  const uid = (await auth())?.user?.id;
  if (!uid) return fail('common.errors.unauthorized');
  await seen(uid);
  return { ok: true };
}

const profileSchema = anamnesisBodySchema.extend({ weightKg: z.string().max(10).nullable().optional(), rate: z.number().int().nullable().optional() });

/**
 * Novidades 1.1 › o teu corpo: peso de hoje, altura, idade, sexo opcional e meta de peso (com ritmo, se não houver
 * coach). Dados de saúde: só com o consentimento. Ficam onde a anamnese os lê (o coach, se houver, vê-os lá).
 */
export async function saveBodyProfile(input: z.input<typeof profileSchema>): Promise<ReleaseResult> {
  const uid = (await auth())?.user?.id;
  if (!uid) return fail('common.errors.unauthorized');
  const u = await db.user.findUnique({ where: { id: uid }, select: { timezone: true, wellbeingConsentAt: true } });
  if (!u?.wellbeingConsentAt) return fail('body.errors.consent');
  const p = profileSchema.safeParse(input);
  if (!p.success) return fail('coach.anamnesis.body.errors.invalid');
  const today = todayInTz(u.timezone);
  const birthYear = resolveBirthYear(p.data, Number(today.slice(0, 4)));
  if (birthYear === undefined) return fail('coach.anamnesis.body.errors.age');

  let grams: number | null = null;
  if (p.data.weightKg?.trim()) {
    try {
      grams = parseKgToGrams(p.data.weightKg);
    } catch {
      return fail('body.errors.weight');
    }
    if (grams === null || grams < WEIGHT_LIMITS.minGrams || grams > WEIGHT_LIMITS.maxGrams) return fail('body.errors.weight');
  }
  if (grams !== null) {
    const date = toDbDate(today);
    await db.bodyWeightEntry.upsert({ where: { userId_date: { userId: uid, date } }, create: { userId: uid, date, grams }, update: { grams } });
  }
  const data = { heightCm: p.data.heightCm, birthYear, sex: p.data.sex };
  await db.coachAnamnesis.upsert({ where: { userId: uid }, create: { userId: uid, ...data }, update: data });
  if (p.data.goal) {
    const err = await applyBodyGoal(uid, { goal: p.data.goal, targetKg: p.data.targetKg, rate: p.data.rate });
    if (err) return fail(err);
  }
  await seen(uid);
  revalidatePath('/', 'layout');
  return { ok: true };
}
