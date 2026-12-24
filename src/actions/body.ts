'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { addDays, compareDates, fromDbDate, isDateISO, toDbDate, todayInTz, type DateISO } from '@/lib/dates';
import { requireFeature } from '@/lib/entitlements/server';
import { parseKgToGrams } from '@/lib/weight';
import { GOAL_RATES, WEIGHT_LIMITS, last7Average } from '@/lib/body/weight';
import { ownPrivateUrl, PRIVATE_TYPES } from '@/lib/media/private';
import { deletePrivate } from '@/lib/media/private-server';
import { getConfig } from '@/lib/config/server';
import { displayName, notifyCoach } from '@/lib/coach/notify';

/**
 * Peso diário, meta e lembrete de pesagem. Todas com `requireFeature('pro')` e Zod; as do peso exigem o
 * consentimento de dados de saúde.
 */
export type BodyResult = { ok: true } | { ok: false; error: string };

const ok = (): BodyResult => ({ ok: true });
const fail = (error = 'common.errors.generic'): BodyResult => ({ ok: false, error });

async function access(needConsent: boolean): Promise<{ uid: string; tz: string } | BodyResult> {
  const s = await auth();
  if (!s?.user?.id) return fail('common.errors.unauthorized');
  await requireFeature(s.user.id, 'pro');
  const u = await db.user.findUnique({ where: { id: s.user.id }, select: { timezone: true, wellbeingConsentAt: true } });
  if (!u) return fail('common.errors.unauthorized');
  if (needConsent && !u.wellbeingConsentAt) return fail('body.errors.consent');
  return { uid: s.user.id, tz: u.timezone };
}

const refresh = () => revalidatePath('/', 'layout');

const dateSchema = z.string().refine((v) => isDateISO(v), 'date');

const photoSchema = z.object({ url: z.string().min(10).max(600), contentType: z.string().max(80), size: z.number().int().positive() });

/**
 * Peso de um dia (hoje ou até 365 dias atrás); o último registo do dia substitui. Com `photo`, a foto de acompanhamento
 * (privada, já enviada para o armazenamento) fica nesse registo e substitui a anterior; se o coach a tinha pedido, é avisado.
 */
export async function logWeight(input: { date: string; kg: string; photo?: z.input<typeof photoSchema> | null }): Promise<BodyResult> {
  const a = await access(true);
  if ('ok' in a) return a;
  const p = z.object({ date: dateSchema, kg: z.string().max(10), photo: photoSchema.nullable().optional() }).safeParse(input);
  if (!p.success) return fail('body.errors.weight');
  const today = todayInTz(a.tz);
  const date = p.data.date as DateISO;
  if (compareDates(date, today) > 0 || compareDates(date, addDays(today, -WEIGHT_LIMITS.maxDaysBack)) < 0) return fail('body.errors.date');
  let grams: number | null;
  try {
    grams = parseKgToGrams(p.data.kg);
  } catch {
    return fail('body.errors.weight');
  }
  if (grams === null || grams < WEIGHT_LIMITS.minGrams || grams > WEIGHT_LIMITS.maxGrams) return fail('body.errors.weight');
  const photo = p.data.photo;
  if (photo) {
    const cfg = await getConfig();
    if (!ownPrivateUrl(photo.url, a.uid, 'PROGRESS') || !PRIVATE_TYPES.PROGRESS.includes(photo.contentType) || photo.size > cfg.coach.imageMaxBytes) return fail('body.errors.photo');
  }
  const key = { userId_date: { userId: a.uid, date: toDbDate(date) } };
  const before = photo ? await db.bodyWeightEntry.findUnique({ where: key, select: { photo: { select: { id: true, url: true } } } }) : null;
  const media = photo ? await db.mediaFile.create({ data: { ownerId: a.uid, kind: 'PROGRESS', url: photo.url, contentType: photo.contentType, size: photo.size, name: 'progresso' } }) : null;
  await db.bodyWeightEntry.upsert({
    where: key,
    create: { userId: a.uid, date: toDbDate(date), grams, photoId: media?.id ?? null },
    update: media ? { grams, photoId: media.id } : { grams },
  });
  if (before?.photo) await deletePrivate(before.photo);
  if (media) {
    // O coach pediu uma foto de acompanhamento: fica respondido e o coach é avisado.
    const link = await db.coachLink.findFirst({ where: { studentId: a.uid, status: 'ACTIVE', consentAt: { not: null }, photoRequestedAt: { not: null } }, select: { id: true, coachId: true } });
    if (link) {
      await db.coachLink.update({ where: { id: link.id }, data: { photoRequestedAt: null } });
      await notifyCoach(link.coachId, 'photoSent', `/coach/students/${a.uid}?tab=body`, { name: await displayName(a.uid) }, `coach-photo-${a.uid}`, { linkId: link.id });
    }
  }
  refresh();
  return ok();
}

/** Tira a foto de um registo de peso (o peso fica) e apaga-a do armazenamento. */
export async function removeWeightPhoto(date: string): Promise<BodyResult> {
  const a = await access(true);
  if ('ok' in a) return a;
  if (!dateSchema.safeParse(date).success) return fail();
  const e = await db.bodyWeightEntry.findUnique({ where: { userId_date: { userId: a.uid, date: toDbDate(date) } }, select: { photo: { select: { id: true, url: true } } } });
  if (e?.photo) {
    await db.bodyWeightEntry.update({ where: { userId_date: { userId: a.uid, date: toDbDate(date) } }, data: { photoId: null } });
    await deletePrivate(e.photo);
  }
  refresh();
  return ok();
}

export async function deleteWeight(date: string): Promise<BodyResult> {
  const a = await access(true);
  if ('ok' in a) return a;
  if (!dateSchema.safeParse(date).success) return fail();
  const e = await db.bodyWeightEntry.findUnique({ where: { userId_date: { userId: a.uid, date: toDbDate(date) } }, select: { photo: { select: { id: true, url: true } } } });
  await db.bodyWeightEntry.deleteMany({ where: { userId: a.uid, date: toDbDate(date) } });
  if (e?.photo) await deletePrivate(e.photo);
  refresh();
  return ok();
}

const goalSchema = z.object({
  direction: z.enum(['GAIN', 'MAINTAIN', 'LOSE']),
  weeklyRateGrams: z.number().int().nullable(),
  targetKg: z.string().max(10).nullable().optional(),
});

/**
 * Objectivo escolhido pela pessoa; ritmo só entre as opções de `GOAL_RATES`. Começa na média desta semana.
 * Com coach ativo, o ritmo é do coach: o que vier do aluno é ignorado (mantém-se o do coach na mesma direcção; numa
 * direcção nova fica por definir, `null`).
 */
export async function setBodyGoal(input: z.input<typeof goalSchema>): Promise<BodyResult> {
  const a = await access(true);
  if ('ok' in a) return a;
  const p = goalSchema.safeParse(input);
  if (!p.success) return fail('body.errors.goal');
  const [coach, current] = await Promise.all([
    db.coachLink.findFirst({ where: { studentId: a.uid, status: 'ACTIVE', consentAt: { not: null } }, select: { id: true } }),
    db.bodyGoal.findUnique({ where: { userId: a.uid }, select: { direction: true, weeklyRateGrams: true } }),
  ]);
  let weeklyRateGrams: number | null;
  if (p.data.direction === 'MAINTAIN') weeklyRateGrams = 0;
  else if (coach) weeklyRateGrams = current?.direction === p.data.direction ? current.weeklyRateGrams : null;
  else {
    const rates: readonly number[] = GOAL_RATES[p.data.direction];
    if (p.data.weeklyRateGrams == null || !rates.includes(p.data.weeklyRateGrams)) return fail('body.errors.goal');
    weeklyRateGrams = p.data.weeklyRateGrams;
  }
  let targetGrams: number | null = null;
  if (p.data.targetKg?.trim() && p.data.direction !== 'MAINTAIN') {
    try {
      targetGrams = parseKgToGrams(p.data.targetKg);
    } catch {
      return fail('body.errors.weight');
    }
    if (targetGrams === null || targetGrams < WEIGHT_LIMITS.minGrams || targetGrams > WEIGHT_LIMITS.maxGrams) return fail('body.errors.weight');
  }
  const today = todayInTz(a.tz);
  const recent = await db.bodyWeightEntry.findMany({
    where: { userId: a.uid, date: { gte: toDbDate(addDays(today, -6)) } },
    select: { date: true, grams: true },
  });
  const avg = last7Average(recent.map((r) => ({ date: fromDbDate(r.date), grams: r.grams })), today);
  const last = avg ?? (await db.bodyWeightEntry.findFirst({ where: { userId: a.uid }, orderBy: { date: 'desc' }, select: { grams: true } }))?.grams;
  if (last == null) return fail('body.errors.noWeight');
  const data = { direction: p.data.direction, weeklyRateGrams, targetGrams, startGrams: last, startedAt: new Date() };
  await db.bodyGoal.upsert({ where: { userId: a.uid }, create: { userId: a.uid, ...data }, update: data });
  refresh();
  return ok();
}

export async function clearBodyGoal(): Promise<BodyResult> {
  const a = await access(false);
  if ('ok' in a) return a;
  await db.bodyGoal.deleteMany({ where: { userId: a.uid } });
  refresh();
  return ok();
}
