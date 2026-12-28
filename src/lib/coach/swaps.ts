import 'server-only';
import { db } from '@/lib/db';
import { dbToAppLocale } from '@/i18n/locales';
import { exerciseName } from '@/lib/fitness/library';
import { usableExercise } from '@/lib/fitness/queries';
import { canCoachRead, canRequestSwap } from './permissions';
import { displayName, notifyCoach } from './notify';

/**
 * Pedidos de troca de exercício (Módulo Coach). O aluno não mexe no programa do coach: pede a troca, o coach recebe o
 * aviso e aprova (a troca é feita, mantendo séries, reps e descanso) ou recusa. Um pedido pendente por item; pedir de
 * novo no mesmo item muda o exercício pedido.
 */

export type SwapRequestResult = 'sent' | 'updated' | 'not_allowed' | 'same';

async function itemContext(itemId: string) {
  return db.workoutItem.findUnique({
    where: { id: itemId },
    select: {
      id: true,
      exerciseId: true,
      workoutId: true,
      workout: { select: { program: { select: { id: true, userId: true, authorId: true, ownerCanEdit: true, coachDraft: true, coachLinkId: true } } } },
    },
  });
}

async function namesOf(ids: string[], userId: string) {
  const [rows, u] = await Promise.all([
    db.exercise.findMany({ where: { id: { in: ids } }, select: { id: true, names: true } }),
    db.user.findUnique({ where: { id: userId }, select: { locale: true } }),
  ]);
  const locale = dbToAppLocale(u?.locale ?? 'PT_PT');
  return new Map(rows.map((r) => [r.id, exerciseName(r.names as Record<string, string>, locale)]));
}

export async function requestSwap(studentId: string, itemId: string, toExerciseId: string, reason: string | null): Promise<SwapRequestResult> {
  const it = await itemContext(itemId);
  const p = it?.workout.program;
  if (!it || !p?.coachLinkId) return 'not_allowed';
  const link = await db.coachLink.findUnique({ where: { id: p.coachLinkId }, select: { id: true, coachId: true, studentId: true, status: true, consentAt: true } });
  if (!canRequestSwap(studentId, p, link) || !link) return 'not_allowed';
  if (it.exerciseId === toExerciseId) return 'same';
  const target = await usableExercise(studentId, toExerciseId);
  if (!target || target.archivedAt) return 'not_allowed';
  const pending = await db.coachSwapRequest.findFirst({ where: { itemId, status: 'PENDING' }, select: { id: true } });
  if (pending) {
    await db.coachSwapRequest.update({ where: { id: pending.id }, data: { toExercise: toExerciseId, reason, createdAt: new Date() } });
  } else {
    await db.coachSwapRequest.create({ data: { linkId: link.id, itemId, fromExercise: it.exerciseId, toExercise: toExerciseId, reason } });
  }
  const names = await namesOf([it.exerciseId, toExerciseId], link.coachId);
  await notifyCoach(link.coachId, 'swapRequested', `/coach/students/${studentId}`, {
    name: await displayName(studentId),
    from: names.get(it.exerciseId) ?? '',
    to: names.get(toExerciseId) ?? '',
  }, undefined, { linkId: link.id });
  return pending ? 'updated' : 'sent';
}

/** O coach decide. Aprovar troca o exercício no programa do aluno (a nota do antigo passa para o novo se não tiver). */
export async function decideSwap(coachId: string, requestId: string, approve: boolean): Promise<boolean> {
  const r = await db.coachSwapRequest.findUnique({
    where: { id: requestId },
    select: { id: true, status: true, itemId: true, toExercise: true, fromExercise: true, link: { select: { id: true, coachId: true, studentId: true, status: true, consentAt: true } }, item: { select: { exerciseId: true, workoutId: true } } },
  });
  if (!r || r.status !== 'PENDING' || !canCoachRead(coachId, r.link.studentId, r.link)) return false;
  const studentId = r.link.studentId;
  if (approve) {
    const target = await usableExercise(studentId, r.toExercise);
    if (!target || target.archivedAt) return false;
    await db.workoutItem.update({ where: { id: r.itemId }, data: { exerciseId: r.toExercise } });
    const [oldNote, newNote] = await Promise.all([
      db.exerciseNote.findUnique({ where: { userId_exerciseId: { userId: studentId, exerciseId: r.item.exerciseId } } }),
      db.exerciseNote.findUnique({ where: { userId_exerciseId: { userId: studentId, exerciseId: r.toExercise } } }),
    ]);
    if (oldNote && !newNote) await db.exerciseNote.create({ data: { userId: studentId, exerciseId: r.toExercise, text: oldNote.text, byAi: oldNote.byAi } });
  }
  await db.coachSwapRequest.update({ where: { id: r.id }, data: { status: approve ? 'APPROVED' : 'REJECTED', decidedAt: new Date() } });
  const names = await namesOf([r.fromExercise, r.toExercise], studentId);
  await notifyCoach(studentId, approve ? 'swapApproved' : 'swapRejected', `/workouts/${r.item.workoutId}`, {
    name: await displayName(coachId),
    from: names.get(r.fromExercise) ?? '',
    to: names.get(r.toExercise) ?? '',
  });
  return true;
}

/** Pedidos pendentes dos itens de um treino (página do treino do aluno): item → exercício pedido. */
export async function pendingSwapsByItem(itemIds: string[], viewerId: string): Promise<Record<string, string>> {
  if (!itemIds.length) return {};
  const rows = await db.coachSwapRequest.findMany({ where: { itemId: { in: itemIds }, status: 'PENDING' }, select: { itemId: true, toExercise: true } });
  const names = await namesOf(rows.map((r) => r.toExercise), viewerId);
  return Object.fromEntries(rows.map((r) => [r.itemId, names.get(r.toExercise) ?? '']));
}

/** R63 — Pedidos pendentes dos itens de um treino, para o coach no treino aberto: item → pedido (para aprovar ou recusar). */
export async function pendingSwapRequestsByItem(itemIds: string[], coachId: string): Promise<Record<string, { id: string; to: string; reason: string | null }>> {
  if (!itemIds.length) return {};
  const rows = await db.coachSwapRequest.findMany({ where: { itemId: { in: itemIds }, status: 'PENDING', link: { coachId } }, select: { id: true, itemId: true, toExercise: true, reason: true } });
  const names = await namesOf(rows.map((r) => r.toExercise), coachId);
  return Object.fromEntries(rows.map((r) => [r.itemId, { id: r.id, to: names.get(r.toExercise) ?? '', reason: r.reason }]));
}

/** Pedidos pendentes de um vínculo (ficha do aluno, para o coach). */
export async function pendingSwapsForLink(linkId: string, coachId: string) {
  const rows = await db.coachSwapRequest.findMany({
    where: { linkId, status: 'PENDING' },
    orderBy: { createdAt: 'asc' },
    select: { id: true, fromExercise: true, toExercise: true, reason: true, createdAt: true, item: { select: { workout: { select: { id: true, name: true } } } } },
  });
  const names = await namesOf(rows.flatMap((r) => [r.fromExercise, r.toExercise]), coachId);
  return rows.map((r) => ({
    id: r.id,
    from: names.get(r.fromExercise) ?? '',
    to: names.get(r.toExercise) ?? '',
    reason: r.reason,
    workoutId: r.item.workout.id,
    workoutName: r.item.workout.name,
  }));
}

/** O aluno pode pedir trocas neste treino? (programa do coach, vínculo ativo) */
export async function swapAllowed(userId: string, workoutId: string): Promise<boolean> {
  const w = await db.fitnessWorkout.findUnique({
    where: { id: workoutId },
    select: { program: { select: { userId: true, authorId: true, ownerCanEdit: true, coachDraft: true, coachLinkId: true } } },
  });
  const p = w?.program;
  if (!p?.coachLinkId || p.userId !== userId) return false;
  const link = await db.coachLink.findUnique({ where: { id: p.coachLinkId }, select: { id: true, coachId: true, studentId: true, status: true, consentAt: true } });
  return canRequestSwap(userId, p, link);
}
