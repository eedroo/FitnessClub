'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { getCoachContext } from '@/lib/coach/server';
import { ownPrivateUrl, PRIVATE_TYPES } from '@/lib/media/private';
import { getConfig } from '@/lib/config/server';

type Result<T = undefined> = ({ ok: true } & (T extends undefined ? object : { data: T })) | { ok: false; error: string };
const fail = (error = 'common.errors.generic') => ({ ok: false as const, error });
const ok = () => ({ ok: true as const });

async function me(): Promise<string | null> {
  return (await auth())?.user?.id ?? null;
}

const fileSchema = z.object({
  url: z.string().min(10).max(600),
  contentType: z.string().max(80),
  size: z.number().int().positive(),
  name: z.string().max(120).optional(),
});

const applySchema = z.object({
  country: z.enum(['PT', 'BR']),
  bio: z.string().trim().max(400).optional().transform((v) => v || null),
  document: fileSchema,
});

/**
 * «Sou coach / personal trainer»: país, documento profissional (PT: título de técnico de exercício físico; BR: CREF)
 * e bio curta. Fica pendente até o admin verificar; pendente ou recusado não convida alunos.
 */
export async function applyAsCoach(input: z.input<typeof applySchema>): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const ctx = await getCoachContext(uid);
  if (!ctx.visible) return fail();
  const p = applySchema.safeParse(input);
  if (!p.success) return fail('coach.apply.errors.invalid');
  const { document: doc } = p.data;
  const cfg = await getConfig();
  if (!ownPrivateUrl(doc.url, uid, 'COACH_DOC') || !PRIVATE_TYPES.COACH_DOC.includes(doc.contentType) || doc.size > cfg.coach.documentMaxBytes) {
    return fail('coach.apply.errors.document');
  }
  if (ctx.profile?.status === 'VERIFIED') return fail();
  const media = await db.mediaFile.create({
    data: { ownerId: uid, kind: 'COACH_DOC', url: doc.url, contentType: doc.contentType, size: doc.size, name: doc.name ?? null },
  });
  const data = { country: p.data.country, bio: p.data.bio, documentId: media.id, status: 'PENDING' as const, rejectReason: null, submittedAt: new Date(), reviewedAt: null };
  await db.coachProfile.upsert({ where: { userId: uid }, create: { userId: uid, seats: cfg.coach.defaultSeats, ...data }, update: data });
  revalidatePath('/settings');
  return ok();
}

/** Bio do coach (também depois de verificado). */
export async function saveCoachBio(bio: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.string().trim().max(400).safeParse(bio);
  if (!p.success) return fail();
  await db.coachProfile.updateMany({ where: { userId: uid }, data: { bio: p.data || null } });
  revalidatePath('/settings');
  return ok();
}
