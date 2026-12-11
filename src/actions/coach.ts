'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { getCoachContext } from '@/lib/coach/server';
import { ownPrivateUrl, PRIVATE_TYPES } from '@/lib/media/private';
import { getConfig } from '@/lib/config/server';
import { acceptInvite, endLink, renewInvite } from '@/lib/coach/links';
import { normalizeInviteCode } from '@/lib/coach/invite-code';
import { anamnesisHealthSchema } from '@/lib/coach/anamnesis';
import { canCoachRead } from '@/lib/coach/permissions';
import { displayName, notifyCoach } from '@/lib/coach/notify';
import { onAnamnesisCompleted } from '@/lib/coach/drafts';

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

// ─── Convites e vínculo ───────────────────────────────────────────────────────────────────────────

/** Novo link e código (os antigos deixam de funcionar). */
export async function renewCoachInvite(): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const profile = await db.coachProfile.findUnique({ where: { userId: uid }, select: { status: true } });
  if (!profile) return fail();
  await renewInvite(uid);
  revalidatePath('/coach');
  return ok();
}

/** Código escrito à mão → token do convite (para abrir o ecrã de consentimento). */
export async function findCoachInvite(code: string): Promise<Result<{ token: string }>> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const c = normalizeInviteCode(code);
  if (!c) return fail('coach.join.errors.code');
  const invite = await db.coachInvite.findUnique({ where: { code: c }, select: { token: true, revokedAt: true } });
  if (!invite || invite.revokedAt) return fail('coach.join.errors.code');
  return { ok: true, data: { token: invite.token } };
}

/** «Aceitar e ligar»: consentimento explícito com data e versão. */
export async function acceptCoachInvite(token: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  if (!z.string().min(10).max(80).safeParse(token).success) return fail('coach.consent.problems.invalid');
  const res = await acceptInvite(token, uid);
  if (!res.ok) return fail(`coach.consent.problems.${res.problem}`);
  revalidatePath('/corpo');
  return ok();
}

/** Terminar o vínculo (aluno ou coach), com a tabela de fim. */
export async function endCoachLink(linkId: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  if (!z.string().min(1).max(40).safeParse(linkId).success) return fail();
  if (!(await endLink(linkId, uid))) return fail();
  revalidatePath('/corpo');
  revalidatePath('/coach');
  return ok();
}

// ─── Anamnese ─────────────────────────────────────────────────────────────────────────────────────

/** O aluno responde (ou atualiza) a secção de saúde da anamnese; o perfil de treino grava-se à parte. Avisa o coach. */
export async function saveAnamnesis(input: z.input<typeof anamnesisHealthSchema>): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = anamnesisHealthSchema.safeParse(input);
  if (!p.success) return fail('coach.anamnesis.errors.invalid');
  const link = await db.coachLink.findFirst({ where: { studentId: uid, status: 'ACTIVE', consentAt: { not: null } }, select: { id: true, coachId: true } });
  if (!link) return fail();
  const now = new Date();
  const data = { ...p.data, completedAt: now, updateRequestedAt: null };
  await db.coachAnamnesis.upsert({ where: { userId: uid }, create: { userId: uid, ...data }, update: data });
  await onAnamnesisCompleted(link.id);
  revalidatePath('/corpo');
  return ok();
}

/** O coach pede ao aluno para atualizar a anamnese (o aluno recebe um aviso). */
export async function requestAnamnesisUpdate(studentId: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  if (!z.string().min(1).max(40).safeParse(studentId).success) return fail();
  const link = await db.coachLink.findFirst({ where: { coachId: uid, studentId, status: 'ACTIVE' }, select: { id: true, coachId: true, studentId: true, status: true, consentAt: true } });
  if (!canCoachRead(uid, studentId, link)) return fail();
  await db.coachAnamnesis.upsert({ where: { userId: studentId }, create: { userId: studentId, updateRequestedAt: new Date() }, update: { updateRequestedAt: new Date() } });
  await notifyCoach(studentId, 'anamnesisRequest', '/anamnesis', { name: await displayName(uid) });
  revalidatePath(`/coach/students/${studentId}`);
  return ok();
}
