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
import { requestCoachProgram } from '@/lib/coach/ai';
import { programAccess } from '@/lib/coach/programs';
import { copyTemplateFor } from '@/lib/fitness/template-copy';
import { translatorFor } from '@/i18n/translator';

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

// ─── Programas do coach (rascunho → revisão → envio) ─────────────────────────────────────────────

async function activeLinkWith(coachId: string, studentId: string) {
  const link = await db.coachLink.findFirst({ where: { coachId, studentId, status: 'ACTIVE' }, select: { id: true, coachId: true, studentId: true, status: true, consentAt: true } });
  return canCoachRead(coachId, studentId, link) ? link! : null;
}

/** Programa do coach para um aluno, com o vínculo ativo (para gerir rascunhos e envios). */
async function coachProgram(coachId: string, programId: string) {
  const access = await programAccess(coachId, programId);
  if (!access || access.isOwner || !access.canEdit) return null;
  const p = await db.fitnessProgram.findUnique({ where: { id: programId }, select: { id: true, userId: true, coachDraft: true, coachLinkId: true, name: true } });
  return p?.coachLinkId ? p : null;
}

/** Novo programa para o aluno: rascunho pela IA (a partir da anamnese), em branco ou a partir de um modelo. */
export async function coachNewProgram(studentId: string, mode: 'ai' | 'blank' | 'template', templateId?: string): Promise<Result<{ programId: string | null }>> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.object({ studentId: z.string().min(1).max(40), mode: z.enum(['ai', 'blank', 'template']), templateId: z.string().max(40).optional() }).safeParse({ studentId, mode, templateId });
  if (!p.success) return fail();
  const link = await activeLinkWith(uid, p.data.studentId);
  if (!link) return fail();
  const draft = { authorId: uid, ownerCanEdit: false, coachDraft: true, coachLinkId: link.id };
  if (p.data.mode === 'ai') {
    if (!(await requestCoachProgram(link.id))) return fail('coach.programs.errors.ai');
    revalidatePath(`/coach/students/${studentId}`);
    return { ok: true, data: { programId: null } };
  }
  let programId: string | null;
  if (p.data.mode === 'template') programId = p.data.templateId ? await copyTemplateFor(p.data.studentId, p.data.templateId, draft) : null;
  else {
    const t = translatorFor((await db.user.findUnique({ where: { id: p.data.studentId }, select: { locale: true } }))?.locale ?? 'PT_PT');
    const agg = await db.fitnessProgram.aggregate({ where: { userId: p.data.studentId }, _max: { order: true } });
    programId = (await db.fitnessProgram.create({ data: { userId: p.data.studentId, name: t('coach.programs.blankName'), order: (agg._max.order ?? -1) + 1, ...draft }, select: { id: true } })).id;
  }
  if (!programId) return fail();
  revalidatePath(`/coach/students/${studentId}`);
  return { ok: true, data: { programId } };
}

/** «Pedir outro»: descarta este rascunho e pede um novo à IA. */
export async function regenerateDraft(programId: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = await coachProgram(uid, programId);
  if (!p?.coachDraft) return fail();
  if (!(await requestCoachProgram(p.coachLinkId!))) return fail('coach.programs.errors.ai');
  await db.fitnessProgram.delete({ where: { id: p.id } });
  revalidatePath(`/coach/students/${p.userId}`);
  return ok();
}

/** Descartar um rascunho (nunca chegou ao aluno). */
export async function discardDraft(programId: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = await coachProgram(uid, programId);
  if (!p?.coachDraft) return fail();
  await db.fitnessProgram.delete({ where: { id: p.id } });
  revalidatePath(`/coach/students/${p.userId}`);
  return ok();
}

/** «Enviar ao aluno»: o rascunho passa a programa do aluno, só de leitura (autor = coach). Avisa o aluno. */
export async function sendProgram(programId: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = await coachProgram(uid, programId);
  if (!p) return fail();
  const workouts = await db.fitnessWorkout.count({ where: { programId: p.id, archivedAt: null, items: { some: {} } } });
  if (!workouts) return fail('coach.programs.errors.empty');
  await db.fitnessProgram.update({ where: { id: p.id }, data: { coachDraft: false, sentAt: new Date(), archivedAt: null } });
  await notifyCoach(p.userId, p.coachDraft ? 'programSent' : 'programUpdated', `/programs/${p.id}`, { name: await displayName(uid), program: p.name });
  revalidatePath(`/coach/students/${p.userId}`);
  revalidatePath('/');
  return ok();
}

/** Dias planeados do aluno (0 = domingo … 6 = sábado), definidos pelo coach. */
export async function setPlannedDays(studentId: string, days: number[]): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.array(z.number().int().min(0).max(6)).max(7).safeParse(days);
  if (!p.success || !z.string().min(1).max(40).safeParse(studentId).success) return fail();
  const link = await activeLinkWith(uid, studentId);
  if (!link) return fail();
  await db.coachLink.update({ where: { id: link.id }, data: { plannedDays: [...new Set(p.data)].sort((a, b) => a - b) } });
  revalidatePath(`/coach/students/${studentId}`);
  return ok();
}
