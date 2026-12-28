'use server';

import { revalidatePath } from 'next/cache';
import type { ExerciseMeasure, ProgramKind } from '@prisma/client';
import { z } from 'zod';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { editableItem, editableProgram, editableWorkout } from '@/lib/coach/programs';
import { copyTemplateFor } from '@/lib/fitness/template-copy';
import { isAdminEmail } from '@/lib/admin';
import { CURRENT_RELEASE } from '@/lib/release';
import { toDbDate, todayInTz } from '@/lib/dates';
import { freeLimitHit, getEntitlements, requireFeature } from '@/lib/entitlements/server';
import { translatorFor } from '@/i18n/translator';
import { findTemplate } from '@/lib/fitness/templates';
import { getFitnessPrefs, recentExerciseRows, recomputeExercisePrs, usableExercise } from '@/lib/fitness/queries';
import { SET_LIMITS, validateSet } from '@/lib/fitness/session';
import { defaultTimeTarget, timeUnit } from '@/lib/fitness/duration';
import { freeWeightLoad } from '@/lib/fitness/load';
import { doubleLoadHistory } from '@/lib/fitness/load-fix';
import { activeSession, endSessionFor, logSetFor, sendRestEvent, type SetPayload } from '@/lib/fitness/write';
import { markGameDirty } from '@/lib/gamification/server';

/**
 * Acções dos treinos. Todas: sessão, `requireFeature('pro')` (sem acesso → 404), Zod e
 * verificação de dono. Os tempos gravam-se como timestamps (`startedAt`, `restEndsAt`).
 */
export type FitnessResult<T = undefined> = ({ ok: true } & (T extends undefined ? object : { data: T })) | { ok: false; error: string };

const fail = (error = 'common.errors.generic') => ({ ok: false as const, error });
const ok = () => ({ ok: true as const });

async function userId(): Promise<string | null> {
  const s = await auth();
  if (!s?.user?.id) return null;
  await requireFeature(s.user.id, 'pro');
  return s.user.id;
}

const refresh = () => revalidatePath('/', 'layout');

const id = z.string().min(1).max(191);
const ids = z.array(id).max(200);
const text = (max: number) => z.string().trim().max(max);
const optText = (max: number) => text(max).nullable().optional().transform((v) => (v ? v : null));

async function nextOrder(model: 'program' | 'workout' | 'item', where: Record<string, string>): Promise<number> {
  const agg =
    model === 'program'
      ? await db.fitnessProgram.aggregate({ where, _max: { order: true } })
      : model === 'workout'
        ? await db.fitnessWorkout.aggregate({ where, _max: { order: true } })
        : await db.workoutItem.aggregate({ where, _max: { order: true } });
  return (agg._max.order ?? -1) + 1;
}

// ─── Preferências e onboarding ────────────────────────────────────────────────────────────────────

const prefsSchema = z.object({
  defaultRestSec: z.number().int().min(10).max(900).optional(),
  restAlert: z.boolean().optional(),
  keepAwake: z.boolean().optional(),
  weighInFrequency: z.enum(['OFF', 'DAILY', 'WEEKLY']).optional(),
  notifyFriendWorkouts: z.boolean().optional(),
  muteCoachReminders: z.boolean().optional(),
});

export async function updateFitnessPrefs(patch: z.input<typeof prefsSchema>): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  const p = prefsSchema.safeParse(patch);
  if (!p.success) return fail();
  await db.fitnessPrefs.upsert({ where: { userId: uid }, create: { userId: uid, ...p.data }, update: p.data });
  refresh();
  return ok();
}


const onboardingSchema = z.object({
  defaultRestSec: z.number().int().min(10).max(900),
  restAlert: z.boolean(),
  templateId: z.string().max(40).nullable().optional(),
  weighInFrequency: z.enum(['OFF', 'DAILY', 'WEEKLY']).optional(),
});

/**
 * Fecha as boas-vindas (o onboarding do app): grava as preferências e `User.onboardedAt`. Aberta a toda a gente
 * com sessão (sem `pro` também se entra, para ver o cadeado); o modelo de programa só se copia com `pro`.
 */
export async function completeFitnessOnboarding(input: z.input<typeof onboardingSchema>): Promise<FitnessResult> {
  const s = await auth();
  const uid = s?.user?.id;
  if (!uid) return fail('common.errors.unauthorized');
  const p = onboardingSchema.safeParse(input);
  if (!p.success) return fail();
  const now = new Date();
  // Conta nova: as novidades da versão atual já não fazem sentido (`releaseSeen`).
  const data = { defaultRestSec: p.data.defaultRestSec, restAlert: p.data.restAlert, weighInFrequency: p.data.weighInFrequency ?? 'OFF', onboardedAt: now, releaseSeen: CURRENT_RELEASE };
  await db.fitnessPrefs.upsert({ where: { userId: uid }, create: { userId: uid, ...data }, update: data });
  await db.user.updateMany({ where: { id: uid, onboardedAt: null }, data: { onboardedAt: now } });
  if (p.data.templateId && (await getEntitlements(uid)).features.pro) await copyTemplateFor(uid, p.data.templateId, {}, isAdminEmail((await auth())?.user?.email));
  refresh();
  return ok();
}

// ─── Programas ────────────────────────────────────────────────────────────────────────────────────

const programSchema = z.object({ name: text(80).min(1), description: optText(280), kind: z.enum(['STRENGTH', 'STRETCH', 'MIXED']).optional() });

export async function createProgram(input: z.input<typeof programSchema>): Promise<FitnessResult<{ id: string }>> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  const p = programSchema.safeParse(input);
  if (!p.success) return fail('fitness.errors.name');
  if (await freeLimitHit(uid, 'programs')) return fail('fitness.errors.freePrograms');
  const order = await nextOrder('program', { userId: uid });
  const program = await db.fitnessProgram.create({
    data: { userId: uid, name: p.data.name, description: p.data.description, kind: (p.data.kind ?? 'STRENGTH') as ProgramKind, order },
    select: { id: true },
  });
  refresh();
  return { ok: true, data: { id: program.id } };
}

export async function updateProgram(programId: string, input: z.input<typeof programSchema>): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  const p = programSchema.safeParse(input);
  if (!id.safeParse(programId).success || !p.success) return fail('fitness.errors.name');
  if (!(await editableProgram(uid, programId))) return fail();
  await db.fitnessProgram.update({ where: { id: programId }, data: p.data });
  refresh();
  return ok();
}

export async function archiveProgram(programId: string): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  if (!id.safeParse(programId).success) return fail();
  await db.fitnessProgram.updateMany({ where: { id: programId, userId: uid }, data: { archivedAt: new Date() } });
  refresh();
  return ok();
}

export async function reorderPrograms(order: string[]): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  if (!ids.safeParse(order).success) return fail();
  await db.$transaction(order.map((pid, i) => db.fitnessProgram.updateMany({ where: { id: pid, userId: uid }, data: { order: i } })));
  refresh();
  return ok();
}

export async function copyTemplate(templateId: string): Promise<FitnessResult<{ id: string }>> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  if (!z.string().max(40).safeParse(templateId).success) return fail();
  if (await freeLimitHit(uid, 'programs')) return fail('fitness.errors.freePrograms');
  const created = await copyTemplateFor(uid, templateId, {}, isAdminEmail((await auth())?.user?.email));
  if (!created) return fail();
  refresh();
  return { ok: true, data: { id: created } };
}

// ─── Treinos ──────────────────────────────────────────────────────────────────────────────────────

const workoutSchema = z.object({ name: text(80).min(1), notes: optText(500) });

export async function createWorkout(programId: string, input: z.input<typeof workoutSchema>): Promise<FitnessResult<{ id: string }>> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  const p = workoutSchema.safeParse(input);
  if (!id.safeParse(programId).success || !p.success) return fail('fitness.errors.name');
  const program = await editableProgram(uid, programId);
  if (!program) return fail();
  if (await freeLimitHit(uid, 'workouts', programId)) return fail('fitness.errors.freeWorkouts');
  const order = await nextOrder('workout', { programId });
  // O treino pertence ao dono do programa (o aluno, quando quem edita é o coach).
  const w = await db.fitnessWorkout.create({ data: { programId, userId: program.ownerId, name: p.data.name, notes: p.data.notes, order }, select: { id: true } });
  refresh();
  return { ok: true, data: { id: w.id } };
}

export async function updateWorkout(workoutId: string, input: z.input<typeof workoutSchema>): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  const p = workoutSchema.safeParse(input);
  if (!id.safeParse(workoutId).success || !p.success) return fail('fitness.errors.name');
  if (!(await editableWorkout(uid, workoutId))) return fail();
  await db.fitnessWorkout.update({ where: { id: workoutId }, data: p.data });
  refresh();
  return ok();
}

export async function archiveWorkout(workoutId: string): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  if (!id.safeParse(workoutId).success) return fail();
  if (!(await editableWorkout(uid, workoutId))) return fail();
  await db.fitnessWorkout.update({ where: { id: workoutId }, data: { archivedAt: new Date() } });
  refresh();
  return ok();
}

export async function reorderWorkouts(programId: string, order: string[]): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  if (!id.safeParse(programId).success || !ids.safeParse(order).success) return fail();
  if (!(await editableProgram(uid, programId))) return fail();
  await db.$transaction(order.map((wid, i) => db.fitnessWorkout.updateMany({ where: { id: wid, programId }, data: { order: i } })));
  refresh();
  return ok();
}

// ─── Itens do treino ──────────────────────────────────────────────────────────────────────────────

async function ownWorkout(uid: string, workoutId: string) {
  const w = await editableWorkout(uid, workoutId);
  return w ? { id: w.workoutId, ownerId: w.ownerId, program: { kind: w.kind as ProgramKind } } : null;
}

/** Alvo por defeito ao acrescentar: 3 × 8–12 (3 × 30 s nos exercícios de tempo, 1 × 20 min no cardio). */
function defaultTarget(measure: ExerciseMeasure, category: string, kind: ProgramKind) {
  if (measure === 'DURATION') return defaultTimeTarget(timeUnit({ measure, category }), kind === 'STRETCH');
  return { targetSets: 3, targetRepsMin: 8, targetRepsMax: 12 };
}

export async function addWorkoutItems(workoutId: string, exerciseIds: string[]): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  if (!id.safeParse(workoutId).success || !ids.min(1).safeParse(exerciseIds).success) return fail();
  const w = await ownWorkout(uid, workoutId);
  if (!w) return fail();
  const exercises = await db.exercise.findMany({
    where: { id: { in: exerciseIds }, archivedAt: null, OR: [{ source: 'LIBRARY' }, { ownerId: w.ownerId }] },
    select: { id: true, measure: true, category: true },
  });
  const byId = new Map(exercises.map((e) => [e.id, e]));
  let order = await nextOrder('item', { workoutId });
  await db.workoutItem.createMany({
    data: exerciseIds.flatMap((eid) => {
      const e = byId.get(eid);
      return e ? [{ workoutId, exerciseId: eid, order: order++, ...defaultTarget(e.measure, e.category, w.program.kind) }] : [];
    }),
  });
  refresh();
  return ok();
}

const itemSchema = z.object({
  targetSets: z.number().int().min(1).max(20).nullable().optional(),
  targetRepsMin: z.number().int().min(1).max(200).nullable().optional(),
  targetRepsMax: z.number().int().min(1).max(200).nullable().optional(),
  targetSec: z.number().int().min(1).max(SET_LIMITS.durationMaxSec).nullable().optional(),
  restSec: z.number().int().min(0).max(900).nullable().optional(),
  notes: optText(280),
});

export async function updateWorkoutItem(itemId: string, patch: z.input<typeof itemSchema>): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  const p = itemSchema.safeParse(patch);
  if (!id.safeParse(itemId).success || !p.success) return fail();
  const data = Object.fromEntries(Object.entries(p.data).filter(([k]) => k in (patch as object)));
  if (data.targetRepsMin != null && data.targetRepsMax != null && (data.targetRepsMax as number) < (data.targetRepsMin as number)) {
    data.targetRepsMax = data.targetRepsMin;
  }
  if (!(await editableItem(uid, itemId))) return fail();
  await db.workoutItem.update({ where: { id: itemId }, data });
  refresh();
  return ok();
}

export async function removeWorkoutItem(itemId: string): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  if (!id.safeParse(itemId).success) return fail();
  if (!(await editableItem(uid, itemId))) return fail();
  await db.workoutItem.delete({ where: { id: itemId } });
  refresh();
  return ok();
}

export async function reorderWorkoutItems(workoutId: string, order: string[]): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  if (!id.safeParse(workoutId).success || !ids.safeParse(order).success) return fail();
  if (!(await editableWorkout(uid, workoutId))) return fail();
  await db.$transaction(order.map((iid, i) => db.workoutItem.updateMany({ where: { id: iid, workoutId }, data: { order: i } })));
  refresh();
  return ok();
}

// ─── Exercícios próprios ──────────────────────────────────────────────────────────────────────────

const customSchema = z.object({
  name: text(80).min(1),
  measure: z.enum(['REPS_WEIGHT', 'REPS', 'DURATION']),
  category: z.enum(['strength', 'stretching', 'cardio', 'plyometrics']).optional(),
  primaryMuscles: z.array(z.string().max(30)).max(5).default([]),
  equipment: z.string().max(30).nullable().optional(),
});

export async function createCustomExercise(input: z.input<typeof customSchema>): Promise<FitnessResult<{ id: string }>> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  const p = customSchema.safeParse(input);
  if (!p.success) return fail('fitness.errors.name');
  if (await freeLimitHit(uid, 'exercises')) return fail('fitness.errors.freeExercises');
  const { name, measure, primaryMuscles, equipment } = p.data;
  const e = await db.exercise.create({
    data: {
      id: `custom_${crypto.randomUUID()}`,
      source: 'CUSTOM',
      ownerId: uid,
      names: { en: name, 'pt-PT': name, 'pt-BR': name },
      category: p.data.category ?? (measure === 'DURATION' ? 'stretching' : 'strength'),
      measure,
      primaryMuscles,
      secondaryMuscles: [],
      equipment: equipment ?? null,
      images: [],
    },
    select: { id: true },
  });
  refresh();
  return { ok: true, data: { id: e.id } };
}

export async function updateCustomExercise(exerciseId: string, input: z.input<typeof customSchema>): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  const p = customSchema.safeParse(input);
  if (!id.safeParse(exerciseId).success || !p.success) return fail('fitness.errors.name');
  const { name, measure, primaryMuscles, equipment, category } = p.data;
  const { count } = await db.exercise.updateMany({
    where: { id: exerciseId, ownerId: uid, source: 'CUSTOM' },
    data: { names: { en: name, 'pt-PT': name, 'pt-BR': name }, measure, primaryMuscles, equipment: equipment ?? null, ...(category && { category }) },
  });
  if (!count) return fail();
  refresh();
  return ok();
}

export async function archiveCustomExercise(exerciseId: string): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  if (!id.safeParse(exerciseId).success) return fail();
  await db.exercise.updateMany({ where: { id: exerciseId, ownerId: uid, source: 'CUSTOM' }, data: { archivedAt: new Date() } });
  refresh();
  return ok();
}

// ─── Sessão ───────────────────────────────────────────────────────────────────────────────────────

/** Começa um treino (ou um treino livre). Já havendo uma sessão activa, devolve essa. */
export async function startSession(workoutId: string | null): Promise<FitnessResult<{ id: string; existing: boolean }>> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  if (workoutId !== null && !id.safeParse(workoutId).success) return fail();
  const active = await db.fitnessSession.findFirst({ where: { userId: uid, endedAt: null }, select: { id: true } });
  if (active) return { ok: true, data: { id: active.id, existing: true } };
  // Treinar é do dono (também nos programas prescritos, que não edita); rascunhos do coach não.
  if (workoutId && !(await db.fitnessWorkout.findFirst({ where: { id: workoutId, userId: uid, program: { coachDraft: false } }, select: { id: true } }))) return fail();
  const user = await db.user.findUnique({ where: { id: uid }, select: { timezone: true } });
  const now = new Date();
  const s = await db.fitnessSession.create({
    data: { userId: uid, workoutId, date: toDbDate(todayInTz(user?.timezone ?? 'UTC', now)), startedAt: now },
    select: { id: true },
  });
  refresh();
  return { ok: true, data: { id: s.id, existing: false } };
}

export async function logSet(
  sessionId: string,
  input: SetPayload,
): Promise<FitnessResult<{ setId: string; restEndsAt: string | null; prKinds: string[] }>> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  return logSetFor(uid, sessionId, input);
}

const setPatchSchema = z.object({
  reps: z.number().int().nullable().optional(),
  weightGrams: z.number().int().nullable().optional(),
  durationSec: z.number().int().nullable().optional(),
});

export async function updateSet(setId: string, patch: z.input<typeof setPatchSchema>): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  const p = setPatchSchema.safeParse(patch);
  if (!id.safeParse(setId).success || !p.success) return fail('fitness.errors.set');
  const set = await db.sessionSet.findFirst({ where: { id: setId, userId: uid }, include: { exercise: { select: { measure: true } } } });
  if (!set) return fail();
  const next = {
    exerciseId: set.exerciseId,
    reps: (p.data.reps === undefined ? set.reps : p.data.reps) ?? undefined,
    weightGrams: (p.data.weightGrams === undefined ? set.weightGrams : p.data.weightGrams) ?? undefined,
    durationSec: (p.data.durationSec === undefined ? set.durationSec : p.data.durationSec) ?? undefined,
  };
  const check = validateSet(set.exercise.measure, next);
  if (!check.ok) return fail(`fitness.errors.${check.reason}`);
  await db.sessionSet.update({
    where: { id: setId },
    data: { reps: next.reps ?? null, weightGrams: next.weightGrams ?? null, durationSec: next.durationSec ?? null },
  });
  await recomputeExercisePrs(uid, set.exerciseId);
  await markGameDirty(uid);
  refresh();
  return ok();
}

export async function deleteSet(setId: string): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  if (!id.safeParse(setId).success) return fail();
  const set = await db.sessionSet.findFirst({ where: { id: setId, userId: uid }, select: { exerciseId: true } });
  if (!set) return ok();
  await db.sessionSet.deleteMany({ where: { id: setId, userId: uid } });
  await recomputeExercisePrs(uid, set.exerciseId);
  await markGameDirty(uid);
  refresh();
  return ok();
}

export async function skipRest(sessionId: string): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  if (!id.safeParse(sessionId).success) return fail();
  await db.fitnessSession.updateMany({ where: { id: sessionId, userId: uid, endedAt: null }, data: { restEndsAt: null, restExerciseId: null } });
  return ok();
}

/** +30 s ou −15 s ao descanso em curso. Um novo aviso substitui o anterior (o job confirma o restEndsAt). */
export async function addRest(sessionId: string, seconds: number): Promise<FitnessResult<{ restEndsAt: string | null }>> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  if (!id.safeParse(sessionId).success || !z.number().int().min(-300).max(300).safeParse(seconds).success) return fail();
  const s = await db.fitnessSession.findFirst({ where: { id: sessionId, userId: uid, endedAt: null }, select: { restEndsAt: true } });
  if (!s?.restEndsAt) return { ok: true, data: { restEndsAt: null } };
  const now = new Date();
  const ends = new Date(Math.max(now.getTime(), s.restEndsAt.getTime() + seconds * 1000));
  const on = ends > now;
  await db.fitnessSession.update({ where: { id: sessionId }, data: { restEndsAt: on ? ends : null, ...(on ? {} : { restExerciseId: null }) } });
  const prefs = await getFitnessPrefs(uid);
  if (on && prefs.restAlert) await sendRestEvent(uid, sessionId, ends);
  return { ok: true, data: { restEndsAt: on ? ends.toISOString() : null } };
}

/** App em segundo plano? Decide se o fim do descanso vai por push. */
export async function setClientHidden(sessionId: string, hidden: boolean): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  if (!id.safeParse(sessionId).success || typeof hidden !== 'boolean') return fail();
  await db.fitnessSession.updateMany({ where: { id: sessionId, userId: uid, endedAt: null }, data: { clientHidden: hidden } });
  return ok();
}

/** "+ Exercício": acrescenta à sessão (o treino guardado não muda). */
export async function addSessionExercise(sessionId: string, exerciseId: string): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  if (!id.safeParse(sessionId).success || !id.safeParse(exerciseId).success) return fail();
  const s = await activeSession(uid, sessionId);
  if (!s || !(await usableExercise(uid, exerciseId))) return fail();
  if (!s.extraExercises.includes(exerciseId)) {
    await db.fitnessSession.update({ where: { id: s.id }, data: { extraExercises: { push: exerciseId } } });
  }
  refresh();
  return ok();
}

export async function setSessionNotes(sessionId: string, notes: string): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  const n = optText(1000).safeParse(notes);
  if (!id.safeParse(sessionId).success || !n.success) return fail();
  await db.fitnessSession.updateMany({ where: { id: sessionId, userId: uid }, data: { notes: n.data } });
  return ok();
}

/** Termina: grava o fim e devolve o resumo da sessão (`next`). */
export async function endSession(sessionId: string): Promise<FitnessResult<{ id: string; next: string }>> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  const res = await endSessionFor(uid, sessionId);
  if (res.ok) refresh();
  return res;
}

/** Descarta uma sessão sem séries. */
export async function discardSession(sessionId: string): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  if (!id.safeParse(sessionId).success) return fail();
  const sets = await db.sessionSet.count({ where: { sessionId } });
  if (sets > 0) return fail('fitness.errors.hasSets');
  await db.fitnessSession.deleteMany({ where: { id: sessionId, userId: uid, endedAt: null } });
  refresh();
  return ok();
}

// ─── Notas (programa, treino e exercício) ─────────────────────────────────────────────────────────

const notesSchema = z.object({
  kind: z.enum(['program', 'workout', 'exercise']),
  targetId: id,
  text: z.string().max(4000).transform((v) => v.trim()),
});

/**
 * Grava as notas de um programa, de um treino ou de um exercício (pessoais: cada pessoa tem as suas). Texto vazio
 * apaga. Escrever à mão tira a marca "gerado pela IA".
 */
export async function saveNotes(input: z.input<typeof notesSchema>): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  const p = notesSchema.safeParse(input);
  if (!p.success) return fail('fitness.errors.notes');
  const { kind, targetId, text } = p.data;
  if (kind === 'program') {
    if (!(await editableProgram(uid, targetId))) return fail();
    await db.fitnessProgram.update({ where: { id: targetId }, data: { notes: text || null, notesByAi: false } });
  } else if (kind === 'workout') {
    if (!(await editableWorkout(uid, targetId))) return fail();
    await db.fitnessWorkout.update({ where: { id: targetId }, data: { notes: text || null, notesByAi: false } });
  } else {
    if (!(await usableExercise(uid, targetId))) return fail();
    if (!text) await db.exerciseNote.deleteMany({ where: { userId: uid, exerciseId: targetId } });
    else
      await db.exerciseNote.upsert({
        where: { userId_exerciseId: { userId: uid, exerciseId: targetId } },
        create: { userId: uid, exerciseId: targetId, text, byAi: false },
        update: { text, byAi: false },
      });
  }
  refresh();
  return ok();
}

/**
 * Trocar o exercício de um item do treino, mantendo o alvo (séries, reps, descanso). A nota do exercício antigo passa
 * para o novo quando este ainda não tem nota.
 */
export async function replaceWorkoutItem(itemId: string, exerciseId: string): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  if (!id.safeParse(itemId).success || !id.safeParse(exerciseId).success) return fail();
  const editable = await editableItem(uid, itemId);
  const item = editable ? { id: editable.itemId, exerciseId: editable.exerciseId } : null;
  // O dono do programa (o aluno, quando é o coach a editar) é quem tem os exercícios e as notas.
  const owner = editable?.ownerId ?? uid;
  const target = await usableExercise(owner, exerciseId);
  if (!item || !target || target.archivedAt) return fail();
  if (item.exerciseId === exerciseId) return ok();
  await db.workoutItem.update({ where: { id: item.id }, data: { exerciseId } });
  const [oldNote, newNote] = await Promise.all([
    db.exerciseNote.findUnique({ where: { userId_exerciseId: { userId: owner, exerciseId: item.exerciseId } } }),
    db.exerciseNote.findUnique({ where: { userId_exerciseId: { userId: owner, exerciseId } } }),
  ]);
  if (oldNote && !newNote) await db.exerciseNote.create({ data: { userId: owner, exerciseId, text: oldNote.text, byAi: oldNote.byAi } });
  refresh();
  return ok();
}

/**
 * Mover todo o histórico (séries) de um exercício para outro, só na conta da pessoa (ex.: registou "Passada com
 * barra" quando fazia com halteres). Os dois têm de medir da mesma forma; os recordes recalculam-se nos dois.
 */
export async function moveExerciseHistory(fromId: string, toId: string): Promise<FitnessResult<{ moved: number }>> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  if (!id.safeParse(fromId).success || !id.safeParse(toId).success || fromId === toId) return fail();
  const [from, to] = await Promise.all([usableExercise(uid, fromId), usableExercise(uid, toId)]);
  if (!from || !to) return fail();
  if (from.measure !== to.measure) return fail('fitness.errors.moveMeasure');
  const { count } = await db.sessionSet.updateMany({ where: { userId: uid, exerciseId: fromId }, data: { exerciseId: toId } });
  // Sessões em curso que tinham o antigo como "+ Exercício" passam a ter o novo.
  const extra = await db.fitnessSession.findMany({ where: { userId: uid, extraExercises: { has: fromId } }, select: { id: true, extraExercises: true } });
  for (const s of extra)
    await db.fitnessSession.update({ where: { id: s.id }, data: { extraExercises: [...new Set(s.extraExercises.map((e) => (e === fromId ? toId : e)))] } });
  await recomputeExercisePrs(uid, toId);
  await recomputeExercisePrs(uid, fromId);
  refresh();
  return { ok: true, data: { moved: count } };
}

/**
 * Halteres registados com o peso de um só (antes da nota da soma): dobra a carga das séries antigas deste exercício.
 * Só exercícios com dois halteres, só na conta da pessoa, uma vez por exercício; os recordes recalculam-se.
 */
export async function doubleDumbbellHistory(exerciseId: string): Promise<FitnessResult<{ sets: number }>> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  if (!id.safeParse(exerciseId).success) return fail();
  const ex = await usableExercise(uid, exerciseId);
  if (!ex || freeWeightLoad(ex) !== 'pair') return fail();
  const res = await doubleLoadHistory(uid, exerciseId);
  if (res === 'already') return fail('fitness.doubleLoad.already');
  await recomputeExercisePrs(uid, exerciseId);
  await markGameDirty(uid);
  refresh();
  return { ok: true, data: { sets: res } };
}

/** Tour de boas-vindas do app visto (ou saltado): não volta a aparecer nesta conta. */
export async function completeTour(): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  const now = new Date();
  // O tour de boas-vindas já apresenta o Hoje: o guia do Hoje (R43) fica visto também.
  await db.fitnessPrefs.upsert({ where: { userId: uid }, create: { userId: uid, tourDoneAt: now, todayTourAt: now }, update: { tourDoneAt: now, todayTourAt: now } });
  return ok();
}

/** Guia do Hoje (R43) visto ou saltado: não volta a aparecer. */
export async function completeTodayTour(): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  const now = new Date();
  await db.fitnessPrefs.upsert({ where: { userId: uid }, create: { userId: uid, todayTourAt: now }, update: { todayTourAt: now } });
  return ok();
}

/** Aviso do plano visto («Entendido»): não volta a aparecer. */
export async function dismissPlanNotice(): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  const now = new Date();
  await db.fitnessPrefs.upsert({ where: { userId: uid }, create: { userId: uid, planNoticeAt: now }, update: { planNoticeAt: now } });
  revalidatePath('/', 'layout');
  return ok();
}

/** Emblemas celebrados (o pop-up fechou): não voltam a aparecer. */
export async function markBadgesSeen(ids: string[]): Promise<FitnessResult> {
  const uid = await userId();
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.array(z.string().max(40)).max(20).safeParse(ids);
  if (!p.success) return fail();
  const prefs = await db.fitnessPrefs.findUnique({ where: { userId: uid }, select: { badgesSeen: true } });
  const seen = [...new Set([...(prefs?.badgesSeen ?? []), ...p.data])];
  await db.fitnessPrefs.upsert({ where: { userId: uid }, create: { userId: uid, badgesSeen: seen, badgesSeenAt: new Date() }, update: { badgesSeen: seen, badgesSeenAt: new Date() } });
  return ok();
}

/** R72 — «Feitos há pouco» no seletor (pedido só quando a folha abre; o coach a escolher para um aluno não pede). */
export async function recentExerciseIds(): Promise<string[]> {
  const uid = await userId();
  if (!uid) return [];
  const rows = await recentExerciseRows(uid);
  const seen: string[] = [];
  for (const r of rows) if (!seen.includes(r.exerciseId) && seen.push(r.exerciseId) === 5) break;
  return seen;
}
