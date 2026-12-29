'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { adminEmails } from '@/lib/admin';
import { pushToUser } from '@/lib/notifications/send';
import { getCoachContext } from '@/lib/coach/server';
import { ownPrivateUrl, PRIVATE_TYPES } from '@/lib/media/private';
import { getConfig } from '@/lib/config/server';
import { acceptInvite, endLink, renewInvite } from '@/lib/coach/links';
import { normalizeInviteCode } from '@/lib/coach/invite-code';
import { anamnesisHealthSchema } from '@/lib/coach/anamnesis';
import { canCoachRead, canCoachSeeWeight, galleryAllowed } from '@/lib/coach/permissions';
import { displayName, notifyCoach } from '@/lib/coach/notify';
import { onAnamnesisCompleted } from '@/lib/coach/drafts';
import { MAX_POST_IMAGES, ownBlobUrl } from '@/lib/media/blob';
import { isAdminEmail } from '@/lib/admin';
import { requestCoachProgram } from '@/lib/coach/ai';
import { briefSchema, type Brief } from '@/lib/coach/brief';
import { LEVELS, copyProgram, libraryCount } from '@/lib/coach/library';
import { coachLimits } from '@/lib/entitlements/limits';
import { programGuideSchema, type ProgramGuide } from '@/lib/ai/program';
import { programAccess } from '@/lib/coach/programs';
import { clearEditSession, programFingerprint, readEditSession, writeEditSession } from '@/lib/coach/edit-session';
import { copyTemplateFor } from '@/lib/fitness/template-copy';
import { translatorFor } from '@/i18n/translator';
import { reminderBlock } from '@/lib/coach/reminder';
import { fromDbDate, isDateISO, toDbDate, todayInTz } from '@/lib/dates';
import { weekStartOf } from '@/lib/weeks';
import { decideSwap, requestSwap } from '@/lib/coach/swaps';
import { validThreadExercise } from '@/lib/coach/session-thread';
import { REVIEW_DEFAULT, isReviewWeeks, reviewDate, type ReviewWeeks } from '@/lib/coach/review';
import { askWeekPlan, type AskResult } from '@/lib/coach/week-plan-server';
import { cleanDays } from '@/lib/coach/week-plan';
import { anamnesisBodySchema, resolveBirthYear, type AnamnesisBodyInput } from '@/lib/body/bmi';
import { GOAL_RATES } from '@/lib/body/weight';
import { applyBodyGoal } from '@/lib/body/goal-server';
import { deletePrivate } from '@/lib/media/private-server';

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
  // Só quem já tem perfil (convidado pelo admin ou pelo link de convite para coach) envia o pedido.
  if (!ctx.visible && !ctx.profile) return fail();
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
  // Os admins ficam a saber que há um pedido para verificar (área interna: texto em PT-PT no código).
  const [admins, name] = await Promise.all([db.user.findMany({ where: { email: { in: adminEmails() } }, select: { id: true } }), displayName(uid)]);
  await Promise.all(admins.map((a) => pushToUser(a.id, { title: 'Pedido de coach', body: `${name} enviou o documento para ser coach.`, url: '/admin/coaches', tag: 'coach-apply' }).catch(() => 0)));
  revalidatePath('/settings', 'layout');
  return ok();
}

/** Bio do coach (também depois de verificado). */
export async function saveCoachBio(bio: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.string().trim().max(400).safeParse(bio);
  if (!p.success) return fail();
  await db.coachProfile.updateMany({ where: { userId: uid }, data: { bio: p.data || null } });
  revalidatePath('/settings', 'layout');
  return ok();
}

/** Galeria do perfil de coach (plano pago): até 4 fotos públicas já enviadas para `posts/<eu>/…`. */
export async function saveCoachGallery(urls: string[]): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.array(z.string().url().max(600)).max(MAX_POST_IMAGES).safeParse(urls);
  if (!p.success || !p.data.every((u) => ownBlobUrl(u, uid, 'posts'))) return fail('coach.gallery.errors.invalid');
  const prof = await db.coachProfile.findUnique({ where: { userId: uid }, select: { paid: true } });
  if (!prof || !galleryAllowed(prof.paid, p.data, MAX_POST_IMAGES)) return fail('coach.gallery.errors.plan');
  await db.coachProfile.update({ where: { userId: uid }, data: { gallery: p.data } });
  revalidatePath('/settings', 'layout');
  revalidatePath(`/coaches/${uid}`);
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
  revalidatePath('/'); // R49: os pedidos do coach vivem no Hoje
  return ok();
}

/** Terminar o vínculo (aluno ou coach), com a tabela de fim. */
export async function endCoachLink(linkId: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  if (!z.string().min(1).max(40).safeParse(linkId).success) return fail();
  if (!(await endLink(linkId, uid))) return fail();
  revalidatePath('/corpo');
  revalidatePath('/'); // R49: os pedidos do coach vivem no Hoje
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
  revalidatePath('/'); // R49: os pedidos do coach vivem no Hoje
  return ok();
}

/** Aluno com coach ativo e consentimento de dados de saúde (o corpo da anamnese é dado de saúde, como o peso). */
async function bodyAccess(): Promise<{ uid: string; tz: string } | null> {
  const uid = await me();
  if (!uid) return null;
  const [u, link] = await Promise.all([
    db.user.findUnique({ where: { id: uid }, select: { timezone: true, wellbeingConsentAt: true } }),
    db.coachLink.findFirst({ where: { studentId: uid, status: 'ACTIVE', consentAt: { not: null } }, select: { id: true } }),
  ]);
  return u?.wellbeingConsentAt && link ? { uid, tz: u.timezone } : null;
}

/**
 * Corpo da anamnese: altura, idade (ano ou idade), sexo opcional e a meta de peso (manter e tonificar, perder ou
 * ganhar, com peso-alvo opcional), que vira a `BodyGoal` a partir do último peso. Grava-se antes de `saveAnamnesis`.
 */
export async function saveAnamnesisBody(input: AnamnesisBodyInput): Promise<Result> {
  const a = await bodyAccess();
  if (!a) return fail('body.errors.consent');
  const p = anamnesisBodySchema.safeParse(input);
  if (!p.success) return fail('coach.anamnesis.body.errors.invalid');
  const year = Number(todayInTz(a.tz).slice(0, 4));
  const birthYear = resolveBirthYear(p.data, year);
  if (birthYear === undefined) return fail('coach.anamnesis.body.errors.age');
  const data = { heightCm: p.data.heightCm, birthYear, sex: p.data.sex };
  await db.coachAnamnesis.upsert({ where: { userId: a.uid }, create: { userId: a.uid, ...data }, update: data });

  if (p.data.goal) {
    // Com coach, o ritmo é dele (ficha › Corpo): fica o que já pôs, ou por definir.
    const err = await applyBodyGoal(a.uid, { goal: p.data.goal, targetKg: p.data.targetKg });
    if (err) return fail(err);
  }
  revalidatePath('/corpo');
  revalidatePath('/'); // R49: os pedidos do coach vivem no Hoje
  return ok();
}

const beforePhotoSchema = z.object({
  slot: z.enum(['front', 'side']),
  photo: z.object({ url: z.string().min(10).max(600), contentType: z.string().max(80), size: z.number().int().positive() }).nullable(),
});

/** Foto do antes (de frente ou de lado): na anamnese ou mais tarde. Privada (PROGRESS); `null` apaga. */
export async function setBeforePhoto(input: z.input<typeof beforePhotoSchema>): Promise<Result> {
  const a = await bodyAccess();
  if (!a) return fail('body.errors.consent');
  const p = beforePhotoSchema.safeParse(input);
  if (!p.success) return fail('body.errors.photo');
  const { slot, photo } = p.data;
  if (photo) {
    const cfg = await getConfig();
    if (!ownPrivateUrl(photo.url, a.uid, 'PROGRESS') || !PRIVATE_TYPES.PROGRESS.includes(photo.contentType) || photo.size > cfg.coach.imageMaxBytes) return fail('body.errors.photo');
  }
  const field = slot === 'front' ? 'beforeFrontId' : 'beforeSideId';
  const before = await db.coachAnamnesis.findUnique({ where: { userId: a.uid }, select: { beforeFront: { select: { id: true, url: true } }, beforeSide: { select: { id: true, url: true } } } });
  const old = slot === 'front' ? before?.beforeFront : before?.beforeSide;
  const media = photo ? await db.mediaFile.create({ data: { ownerId: a.uid, kind: 'PROGRESS', url: photo.url, contentType: photo.contentType, size: photo.size, name: `antes-${slot}` } }) : null;
  await db.coachAnamnesis.upsert({ where: { userId: a.uid }, create: { userId: a.uid, [field]: media?.id ?? null }, update: { [field]: media?.id ?? null } });
  if (old) await deletePrivate(old);
  revalidatePath('/anamnesis');
  return ok();
}

/** O aluno diz o que quer do coach: um programa novo ou acompanhamento do que já faz (arranque com coach). */
export async function setCoachGoal(wantsProgram: boolean): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  if (!z.boolean().safeParse(wantsProgram).success) return fail();
  const { count } = await db.coachLink.updateMany({ where: { studentId: uid, status: 'ACTIVE', consentAt: { not: null } }, data: { wantsProgram } });
  return count ? ok() : fail();
}

/** Modo coach (só interface): a navegação passa a ser a do coach. Só para quem tem perfil de coach. */
export async function setCoachMode(on: boolean): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  if (!z.boolean().safeParse(on).success) return fail();
  if (on && !(await db.coachProfile.findUnique({ where: { userId: uid }, select: { userId: true } }))) return fail();
  await db.fitnessPrefs.upsert({ where: { userId: uid }, create: { userId: uid, coachMode: on }, update: { coachMode: on } });
  revalidatePath('/', 'layout');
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
  if (!access || !access.coachAuthor || !access.canEdit) return null; // só os que ele fez (não os do próprio aluno)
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
  if (p.data.mode === 'template') programId = p.data.templateId ? await copyTemplateFor(p.data.studentId, p.data.templateId, draft, isAdminEmail((await auth())?.user?.email)) : null;
  else {
    const t = translatorFor((await db.user.findUnique({ where: { id: p.data.studentId }, select: { locale: true } }))?.locale ?? 'PT_PT');
    const agg = await db.fitnessProgram.aggregate({ where: { userId: p.data.studentId }, _max: { order: true } });
    programId = (await db.fitnessProgram.create({ data: { userId: p.data.studentId, name: t('coach.programs.blankName'), order: (agg._max.order ?? -1) + 1, ...draft }, select: { id: true } })).id;
  }
  if (!programId) return fail();
  revalidatePath(`/coach/students/${studentId}`);
  return { ok: true, data: { programId } };
}

/** «Gerar com IA» depois do briefing do coach (divisão, dias, minutos, ênfase, foco e notas). */
export async function coachGenerateProgram(studentId: string, brief: Brief): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const id = z.string().min(1).max(40).safeParse(studentId);
  const b = briefSchema.safeParse(brief);
  if (!id.success || !b.success) return fail();
  const link = await activeLinkWith(uid, id.data);
  if (!link) return fail();
  const pending = await db.aiRequest.count({ where: { coachId: uid, userId: id.data, kind: 'COACH_PROGRAM', status: 'PENDING' } });
  if (pending) return fail('coach.generate.errors.pending');
  if (!(await requestCoachProgram(link.id, b.data))) return fail('coach.programs.errors.ai');
  revalidatePath(`/coach/students/${id.data}`);
  revalidatePath('/coach/programs');
  return ok();
}

/** O coach revê o guia do programa (cartões que o aluno lê antes dos treinos). */
export async function saveProgramGuide(programId: string, guide: ProgramGuide): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const g = programGuideSchema.safeParse(guide);
  if (!g.success || typeof programId !== 'string') return fail();
  // Programa de um aluno feito por este coach, ou um da sua biblioteca.
  const p =
    (await coachProgram(uid, programId.slice(0, 40))) ??
    (await db.fitnessProgram.findFirst({ where: { id: programId.slice(0, 40), userId: uid, library: true }, select: { id: true } }));
  if (!p) return fail();
  const empty = Object.values(g.data).every((v) => !v);
  await db.fitnessProgram.update({ where: { id: p.id }, data: { guide: empty ? Prisma.DbNull : g.data } });
  revalidatePath(`/programs/${p.id}`);
  return ok();
}

// ─── Biblioteca do coach ─────────────────────────────────────────────────────────────────────────

/** Ainda cabe mais um na biblioteca? (coach sem plano pago: limite da config). */
async function libraryRoom(coachId: string): Promise<boolean> {
  const [cfg, profile, used] = await Promise.all([getConfig(), db.coachProfile.findUnique({ where: { userId: coachId }, select: { paid: true } }), libraryCount(coachId)]);
  const { library } = coachLimits(!!profile?.paid, cfg);
  return library === null || used < library;
}

async function requireCoach(uid: string) {
  const ctx = await getCoachContext(uid);
  return !!ctx.profile && ctx.visible;
}

/** Novo programa na biblioteca (vazio), para montar e atribuir aos alunos. */
export async function createLibraryProgram(name: string, level: string): Promise<Result<{ programId: string }>> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.object({ name: z.string().trim().min(1).max(80), level: z.enum(LEVELS) }).safeParse({ name, level });
  if (!p.success) return fail('fitness.errors.name');
  if (!(await requireCoach(uid))) return fail();
  if (!(await libraryRoom(uid))) return fail('coach.library.errors.limit');
  const agg = await db.fitnessProgram.aggregate({ where: { userId: uid }, _max: { order: true } });
  const created = await db.fitnessProgram.create({ data: { userId: uid, name: p.data.name, library: true, level: p.data.level, order: (agg._max.order ?? -1) + 1 }, select: { id: true } });
  revalidatePath('/coach/programs');
  return { ok: true, data: { programId: created.id } };
}

/** Guarda na biblioteca uma cópia de um programa do aluno feito por este coach. */
export async function saveToLibrary(programId: string, level: string): Promise<Result<{ programId: string }>> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const lv = z.enum(LEVELS).safeParse(level);
  if (!lv.success || typeof programId !== 'string') return fail();
  const p = await coachProgram(uid, programId.slice(0, 40));
  if (!p) return fail();
  if (!(await libraryRoom(uid))) return fail('coach.library.errors.limit');
  const id = await copyProgram(p.id, { userId: uid, authorId: null, ownerCanEdit: true, coachDraft: false, coachLinkId: null, library: true, level: lv.data });
  if (!id) return fail();
  revalidatePath('/coach/programs');
  return { ok: true, data: { programId: id } };
}

/** Atribui um programa da biblioteca a um aluno: fica como rascunho para rever e enviar. */
export async function assignLibraryProgram(programId: string, studentId: string): Promise<Result<{ programId: string }>> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.object({ programId: z.string().min(1).max(40), studentId: z.string().min(1).max(40) }).safeParse({ programId, studentId });
  if (!p.success) return fail();
  const src = await db.fitnessProgram.findFirst({ where: { id: p.data.programId, userId: uid, library: true, archivedAt: null }, select: { id: true } });
  const link = await activeLinkWith(uid, p.data.studentId);
  if (!src || !link) return fail();
  const id = await copyProgram(src.id, { userId: p.data.studentId, authorId: uid, ownerCanEdit: false, coachDraft: true, coachLinkId: link.id, library: false, level: null });
  if (!id) return fail();
  revalidatePath('/coach/programs');
  revalidatePath(`/coach/students/${p.data.studentId}`);
  return { ok: true, data: { programId: id } };
}

/** Muda o nível de um programa da biblioteca. */
export async function setLibraryLevel(programId: string, level: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const lv = z.enum(LEVELS).safeParse(level);
  if (!lv.success || typeof programId !== 'string') return fail();
  const r = await db.fitnessProgram.updateMany({ where: { id: programId.slice(0, 40), userId: uid, library: true }, data: { level: lv.data } });
  if (!r.count) return fail();
  revalidatePath('/coach/programs');
  revalidatePath(`/programs/${programId}`);
  return ok();
}

/** «Pedir outro»: descarta este rascunho e pede um novo à IA (com o mesmo briefing). */
export async function regenerateDraft(programId: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = await coachProgram(uid, programId);
  if (!p?.coachDraft) return fail();
  const prev = await db.aiRequest.findFirst({ where: { coachId: uid, userId: p.userId, kind: 'COACH_PROGRAM', result: { path: ['programId'], equals: p.id } }, select: { facts: true } });
  const brief = briefSchema.safeParse((prev?.facts as { brief?: unknown } | null)?.brief);
  if (!(await requestCoachProgram(p.coachLinkId!, brief.success ? brief.data : undefined))) return fail('coach.programs.errors.ai');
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

/** R54: semanas do prazo (2/4/6/8/12) ou null (sem prazo). */
const reviewWeeksSchema = z.union([z.null(), z.number().refine(isReviewWeeks)]);

/** R54: dia do prazo contado a partir de hoje no fuso do aluno. */
async function reviewFromToday(studentId: string, weeks: ReviewWeeks | null) {
  if (weeks == null) return null;
  const u = await db.user.findUnique({ where: { id: studentId }, select: { timezone: true } });
  return toDbDate(reviewDate(todayInTz(u?.timezone ?? 'UTC'), weeks)!);
}

/**
 * «Enviar ao aluno»: o rascunho passa a programa do aluno, só de leitura (autor = coach). Avisa o aluno. R54: no
 * primeiro envio leva o prazo de revisão (4 semanas por defeito, ou nenhum); enviar uma atualização só muda o prazo se
 * vier um (R56: a barra pede-o quando o prazo já chegou).
 */
export async function sendProgram(programId: string, reviewWeeks?: number | null): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const weeks = reviewWeeksSchema.safeParse(reviewWeeks === undefined ? REVIEW_DEFAULT : reviewWeeks);
  if (!weeks.success) return fail();
  const p = await coachProgram(uid, programId);
  if (!p) return fail();
  const workouts = await db.fitnessWorkout.count({ where: { programId: p.id, archivedAt: null, items: { some: {} } } });
  if (!workouts) return fail('coach.programs.errors.empty');
  // R56: numa atualização, o prazo só muda quando vem um (a barra pede-o se o prazo já chegou: «Ajustar» tira a tarefa).
  const review = p.coachDraft || reviewWeeks !== undefined ? { reviewAt: await reviewFromToday(p.userId, weeks.data as ReviewWeeks | null), reviewNotifiedAt: null } : {};
  await db.fitnessProgram.update({ where: { id: p.id }, data: { coachDraft: false, sentAt: new Date(), archivedAt: null, ...review } });
  // R56: um programa novo substitui a revisão dos anteriores deste vínculo («Programa novo» tira a tarefa).
  if (p.coachDraft) await db.fitnessProgram.updateMany({ where: { coachLinkId: p.coachLinkId, id: { not: p.id }, reviewAt: { not: null } }, data: { reviewAt: null, reviewNotifiedAt: null } });
  await notifyCoach(p.userId, p.coachDraft ? 'programSent' : 'programUpdated', `/programs/${p.id}`, { name: await displayName(uid), program: p.name });
  revalidatePath(`/coach/students/${p.userId}`);
  revalidatePath('/');
  return ok();
}

/**
 * R54 — Mudar o prazo de revisão de um programa já enviado («Manter» no aviso, ou o prazo na barra do coach): conta de
 * hoje no fuso do aluno; null tira o prazo. O aviso do prazo anterior deixa de contar (um aviso por prazo).
 */
export async function setProgramReview(programId: string, weeks: number | null): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const w = reviewWeeksSchema.safeParse(weeks);
  if (!w.success) return fail();
  const p = await coachProgram(uid, programId);
  if (!p || p.coachDraft) return fail();
  await db.fitnessProgram.update({ where: { id: p.id }, data: { reviewAt: await reviewFromToday(p.userId, w.data as ReviewWeeks | null), reviewNotifiedAt: null } });
  revalidatePath('/coach');
  revalidatePath(`/coach/students/${p.userId}`);
  revalidatePath(`/programs/${p.id}`);
  return ok();
}

/** Programa do próprio aluno que o coach pode editar (não feito por ele), ou null. */
async function studentProgramFor(coachId: string, programId: string) {
  if (!z.string().min(1).max(40).safeParse(programId).success) return null;
  const access = await programAccess(coachId, programId);
  return access && !access.isOwner && !access.coachAuthor && access.canEdit ? access : null;
}

/** Fecha a sessão de edição aberta: se o programa mudou desde que abriu, avisa o aluno. Devolve se mudou. */
async function closeEditSession(coachId: string): Promise<boolean> {
  const s = readEditSession();
  clearEditSession();
  if (!s) return false;
  const access = await studentProgramFor(coachId, s.programId);
  if (!access) return false;
  const now = await programFingerprint(access.id);
  if (!now || now === s.fingerprint) return false;
  const p = await db.fitnessProgram.findUnique({ where: { id: access.id }, select: { name: true } });
  if (p) await notifyCoach(access.ownerId, 'programUpdated', `/programs/${access.id}`, { name: await displayName(coachId), program: p.name });
  return true;
}

/** «Editar» num programa do próprio aluno: abre o modo de edição (fecha, com aviso se for o caso, outro que esteja aberto). */
export async function startStudentProgramEdit(programId: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const access = await studentProgramFor(uid, programId);
  if (!access) return fail();
  if (readEditSession()?.programId !== access.id) await closeEditSession(uid);
  const fingerprint = await programFingerprint(access.id);
  if (!fingerprint) return fail();
  writeEditSession({ programId: access.id, fingerprint });
  return ok();
}

/** «Concluir edição»: fecha o modo de edição; com alterações, o aluno recebe o aviso «Programa atualizado». */
export async function finishStudentProgramEdit(programId: string): Promise<Result<{ changed: boolean }>> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  if (readEditSession()?.programId !== programId) return { ok: true, data: { changed: false } };
  const changed = await closeEditSession(uid);
  return { ok: true, data: { changed } };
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

/* ── Entrega 6: lembrete, comentários, notas privadas, alertas ── */

/** «Lembrar de treinar»: 1 por aluno por dia, só se ainda não treinou hoje e não silenciou. Abre o programa do dia. */
export async function remindStudent(studentId: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  if (!z.string().min(1).max(40).safeParse(studentId).success) return fail();
  const link = await activeLinkWith(uid, studentId);
  const student = await db.user.findUnique({ where: { id: studentId }, select: { timezone: true, fitnessPrefs: { select: { muteCoachReminders: true } } } });
  if (!student) return fail();
  const today = todayInTz(student.timezone);
  const [cfg, trained, sent] = await Promise.all([
    getConfig(),
    db.fitnessSession.count({ where: { userId: studentId, endedAt: { not: null }, date: toDbDate(today) } }),
    db.coachReminder.count({ where: { studentId, date: toDbDate(today) } }),
  ]);
  const block = reminderBlock({ linkActive: !!link, muted: student.fitnessPrefs?.muteCoachReminders ?? false, trainedToday: trained > 0, sentToday: sent, perDay: cfg.coach.reminderPerDay });
  if (block) return fail(`coach.remind.errors.${block}`);
  try {
    await db.coachReminder.create({ data: { linkId: link!.id, studentId, date: toDbDate(today) } });
  } catch {
    return fail('coach.remind.errors.already_sent'); // dois cliques ao mesmo tempo: o índice único decide
  }
  const program = await db.fitnessProgram.findFirst({
    where: { userId: studentId, coachLinkId: link!.id, coachDraft: false, archivedAt: null },
    orderBy: { sentAt: 'desc' },
    select: { id: true },
  });
  await notifyCoach(studentId, 'remind', program ? `/programs/${program.id}` : '/', { coach: await displayName(uid) });
  revalidatePath('/coach');
  return ok();
}

/** Comentário do coach a um treino do aluno (o aluno recebe um aviso e vê-o no resumo do treino). */
export async function commentSession(sessionId: string, text: string, exerciseId?: string | null): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z
    .object({ sessionId: z.string().min(1).max(40), text: z.string().trim().min(1).max(1000), exerciseId: z.string().max(120).nullish() })
    .safeParse({ sessionId, text, exerciseId });
  if (!p.success) return fail();
  const s = await db.fitnessSession.findUnique({ where: { id: p.data.sessionId }, select: { id: true, userId: true, workout: { select: { name: true } }, sets: { select: { exerciseId: true } } } });
  if (!s) return fail();
  const link = await activeLinkWith(uid, s.userId);
  if (!link) return fail();
  // R55: o exercício ligado tem de ser desta sessão.
  if (!validThreadExercise(p.data.exerciseId, s.sets.map((x) => x.exerciseId))) return fail();
  await db.coachComment.create({ data: { linkId: link.id, sessionId: s.id, text: p.data.text, exerciseId: p.data.exerciseId || null } });
  // R55: o aviso abre a conversa do treino (antes abria o Hoje, com o pop-up).
  const student = await db.user.findUnique({ where: { id: s.userId }, select: { locale: true } });
  const workout = s.workout?.name ?? translatorFor(student?.locale ?? 'PT_PT')('coach.commentSheet.freeWorkout');
  await notifyCoach(s.userId, 'comment', `/sessions/${s.id}/conversation`, { name: await displayName(uid), workout }, `coach-comment-${s.id}`);
  revalidatePath(`/coach/students/${s.userId}/sessions/${s.id}`);
  revalidatePath(`/sessions/${s.id}/conversation`);
  return ok();
}

/** Notas privadas do coach sobre o aluno (o aluno nunca as vê). */
export async function saveCoachNotes(studentId: string, text: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.object({ studentId: z.string().min(1).max(40), text: z.string().max(4000) }).safeParse({ studentId, text });
  if (!p.success) return fail();
  const link = await activeLinkWith(uid, p.data.studentId);
  if (!link) return fail();
  await db.coachLink.update({ where: { id: link.id }, data: { privateNotes: p.data.text.trim() || null } });
  revalidatePath(`/coach/students/${p.data.studentId}`);
  return ok();
}

/** Alertas configuráveis do coach (dias sem treinar, queda % nos treinos por semana). */
export async function saveCoachAlerts(alertDays: number, alertDropPct: number): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.object({ alertDays: z.number().int().min(1).max(60), alertDropPct: z.number().int().min(10).max(100) }).safeParse({ alertDays, alertDropPct });
  if (!p.success) return fail();
  const n = await db.coachProfile.updateMany({ where: { userId: uid }, data: p.data });
  if (!n.count) return fail();
  revalidatePath('/coach');
  return ok();
}

// ─── Pedidos de troca de exercício ────────────────────────────────────────────────────────────────

const swapSchema = z.object({
  itemId: z.string().min(1).max(40),
  exerciseId: z.string().min(1).max(191),
  reason: z.string().trim().max(200).optional().transform((v) => v || null),
});

/** Aluno: pedir ao coach para trocar um exercício do programa dele (o coach aprova ou recusa). */
export async function requestExerciseSwap(itemId: string, exerciseId: string, reason?: string): Promise<Result<{ status: 'sent' | 'updated' }>> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = swapSchema.safeParse({ itemId, exerciseId, reason });
  if (!p.success) return fail();
  const r = await requestSwap(uid, p.data.itemId, p.data.exerciseId, p.data.reason);
  if (r === 'same') return fail('coach.swap.errors.same');
  if (r === 'not_allowed') return fail('coach.swap.errors.notAllowed');
  revalidatePath('/workouts/[id]', 'page');
  return { ok: true, data: { status: r } };
}

/** Coach: aprovar (a troca é feita) ou recusar um pedido de troca. */
export async function decideExerciseSwap(requestId: string, approve: boolean): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.object({ id: z.string().min(1).max(40), approve: z.boolean() }).safeParse({ id: requestId, approve });
  if (!p.success) return fail();
  if (!(await decideSwap(uid, p.data.id, p.data.approve))) return fail('coach.swap.errors.gone');
  revalidatePath('/coach/students/[id]', 'page');
  return ok();
}

/* ── R12: fecho semanal — «que dias vais treinar na próxima semana?» ── */

/** O coach pergunta a um aluno os dias da semana seguinte (no fuso do aluno). */
export async function askNextWeekDays(studentId: string, which: 'next' | 'current' | 'auto' = 'auto'): Promise<Result<{ status: AskResult }>> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  if (!z.string().min(1).max(40).safeParse(studentId).success || !z.enum(['next', 'current', 'auto']).safeParse(which).success) return fail();
  const status = await askWeekPlan(uid, studentId, which);
  if (status === 'no_link') return fail();
  revalidatePath(`/coach/students/${studentId}`);
  return { ok: true, data: { status } };
}

/** «Perguntar a todos»: a cada aluno ativo que ainda não respondeu para a semana a planear (R60: `planningWeekStart`). */
export async function askNextWeekDaysAll(): Promise<Result<{ asked: number }>> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const links = await db.coachLink.findMany({ where: { coachId: uid, status: 'ACTIVE', consentAt: { not: null } }, select: { studentId: true } });
  let asked = 0;
  for (const l of links) if ((await askWeekPlan(uid, l.studentId)) === 'asked') asked++;
  revalidatePath('/coach');
  return { ok: true, data: { asked } };
}

/** O aluno responde (os dias valem só para essa semana) e o coach é avisado. */
export async function answerWeekPlan(planId: string, days: number[], note: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.object({ planId: z.string().min(1).max(40), days: z.array(z.number().int().min(0).max(6)).max(7), note: z.string().trim().max(300) }).safeParse({ planId, days, note });
  if (!p.success) return fail();
  const plan = await db.coachWeekPlan.findFirst({
    where: { id: p.data.planId, link: { studentId: uid, status: 'ACTIVE', consentAt: { not: null } } },
    select: { id: true, weekStart: true, link: { select: { id: true, coachId: true, student: { select: { timezone: true } } } } },
  });
  if (!plan) return fail();
  const clean = cleanDays(p.data.days);
  await db.coachWeekPlan.update({ where: { id: plan.id }, data: { days: clean, note: p.data.note || null, answeredAt: new Date() } });
  const current = fromDbDate(plan.weekStart) === weekStartOf(todayInTz(plan.link.student.timezone));
  await notifyCoach(plan.link.coachId, current ? 'weekPlanAnsweredNow' : 'weekPlanAnswered', `/coach/students/${uid}`, { name: await displayName(uid), n: clean.length }, `coach-week-plan-${uid}`, { linkId: plan.link.id, key: 'weekPlanAnswered' });
  revalidatePath('/coach-plan');
  revalidatePath('/corpo');
  revalidatePath('/'); // R49: os pedidos do coach vivem no Hoje
  return ok();
}

/* ── R13: fotos de acompanhamento ── */

/** Vínculo ativo com o aluno e o consentimento de saúde dele (as fotos são como o peso). */
async function photoAccess(uid: string, studentId: string) {
  const link = await activeLinkWith(uid, studentId);
  const student = await db.user.findUnique({ where: { id: studentId }, select: { wellbeingConsentAt: true } });
  return link && canCoachSeeWeight(uid, studentId, link, !!student?.wellbeingConsentAt) ? link : null;
}

/** «Pedir foto de acompanhamento»: o aluno é avisado e abre o registo de peso já com a foto. */
export async function requestProgressPhoto(studentId: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  if (!z.string().min(1).max(40).safeParse(studentId).success) return fail();
  const link = await photoAccess(uid, studentId);
  if (!link) return fail('coach.photos.errors.noConsent');
  await db.coachLink.update({ where: { id: link.id }, data: { photoRequestedAt: new Date() } });
  await notifyCoach(studentId, 'photoRequested', '/weight?new=1', { coach: await displayName(uid) }, 'coach-photo-request');
  revalidatePath(`/coach/students/${studentId}`);
  return ok();
}

/** Ficha › Corpo: o coach define o ritmo semanal da meta do aluno (opções de `GOAL_RATES`). O aluno é avisado. */
export async function setStudentGoalRate(studentId: string, weeklyRateGrams: number): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.object({ studentId: z.string().min(1).max(40), rate: z.number().int() }).safeParse({ studentId, rate: weeklyRateGrams });
  if (!p.success) return fail();
  if (!(await photoAccess(uid, studentId))) return fail('coach.photos.errors.noConsent');
  const goal = await db.bodyGoal.findUnique({ where: { userId: studentId }, select: { direction: true } });
  if (!goal || goal.direction === 'MAINTAIN') return fail();
  const rates: readonly number[] = GOAL_RATES[goal.direction];
  if (!rates.includes(p.data.rate)) return fail('body.errors.goal');
  await db.bodyGoal.update({ where: { userId: studentId }, data: { weeklyRateGrams: p.data.rate } });
  await notifyCoach(studentId, 'goalRateSet', '/weight', { coach: await displayName(uid) }, 'coach-goal-rate');
  revalidatePath(`/coach/students/${studentId}`);
  return ok();
}

/** O coach escolhe duas fotos e envia ao aluno a comparação (o aluno abre-a e decide se publica). */
export async function suggestComparison(studentId: string, a: string, b: string): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.object({ studentId: z.string().min(1).max(40), a: z.string().refine(isDateISO), b: z.string().refine(isDateISO) }).safeParse({ studentId, a, b });
  if (!p.success) return fail();
  if (!(await photoAccess(uid, studentId))) return fail('coach.photos.errors.noConsent');
  const n = await db.bodyWeightEntry.count({ where: { userId: studentId, photoId: { not: null }, date: { in: [toDbDate(p.data.a), toDbDate(p.data.b)] } } });
  if (n !== 2) return fail();
  await notifyCoach(studentId, 'compareSuggested', `/corpo?a=${p.data.a}&b=${p.data.b}#evolucao`, { coach: await displayName(uid) }, 'coach-compare');
  return ok();
}

/**
 * R48 — O aluno escolhe aparecer na Equipa do coach (foto, nome e nível). Só no próprio vínculo ativo e com
 * consentimento; quando a ligação termina, sai sozinho (a Equipa só lista vínculos ativos).
 */
export async function setShowInTeam(linkId: string, show: boolean): Promise<Result> {
  const uid = await me();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.object({ linkId: z.string().min(1).max(40), show: z.boolean() }).safeParse({ linkId, show });
  if (!p.success) return fail();
  const res = await db.coachLink.updateMany({
    where: { id: p.data.linkId, studentId: uid, status: 'ACTIVE', consentAt: { not: null } },
    data: { showInTeam: p.data.show },
  });
  if (!res.count) return fail();
  const handle = (await db.coachLink.findUnique({ where: { id: p.data.linkId }, select: { coach: { select: { socialProfile: { select: { handle: true } } } } } }))?.coach.socialProfile?.handle;
  if (handle) revalidatePath(`/u/${handle}`);
  return ok();
}
