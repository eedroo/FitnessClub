'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { featureRequestSchema, requestBlock } from '@/lib/feedback/requests';

type Result = { ok: true } | { ok: false; error: string };

/** «Pedir funcionalidade» (Definições e área do coach). */
export async function submitFeatureRequest(input: { category: string; text: string; fromCoach?: boolean }): Promise<Result> {
  const uid = (await auth())?.user?.id;
  if (!uid) return { ok: false, error: 'common.errors.unauthorized' };
  const p = featureRequestSchema.safeParse(input);
  if (!p.success) return { ok: false, error: 'requests.errors.invalid' };
  const sent = await db.featureRequest.count({ where: { userId: uid, createdAt: { gte: new Date(Date.now() - 86_400_000) } } });
  if (requestBlock(sent)) return { ok: false, error: 'requests.errors.limit' };
  await db.featureRequest.create({ data: { userId: uid, category: p.data.category, text: p.data.text, fromCoach: !!p.data.fromCoach } });
  revalidatePath('/admin/requests');
  return { ok: true };
}
