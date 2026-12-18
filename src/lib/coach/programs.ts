import 'server-only';
import { db } from '@/lib/db';
import { canEditProgram, canViewProgram, type ProgramFacts } from './permissions';

/**
 * Acesso a programas com autor e dono (Módulo Coach). Todas as actions de edição passam por aqui:
 * o dono edita os seus (não os prescritos); o coach autor edita os que prescreveu enquanto o vínculo estiver ativo.
 */
const programSelect = { id: true, userId: true, authorId: true, ownerCanEdit: true, coachDraft: true, coachLinkId: true, kind: true } as const;

async function linkFor(p: ProgramFacts) {
  if (!p.coachLinkId) return null;
  return db.coachLink.findUnique({ where: { id: p.coachLinkId }, select: { id: true, coachId: true, studentId: true, status: true, consentAt: true } });
}

/** Vínculo ativo entre `uid` (coach) e o dono do programa: dá acesso a todos os programas do aluno. */
async function ownerLinkFor(uid: string, p: ProgramFacts) {
  if (p.userId === uid) return null;
  return db.coachLink.findFirst({ where: { coachId: uid, studentId: p.userId, status: 'ACTIVE' }, select: { coachId: true, studentId: true, status: true, consentAt: true } });
}

export interface ProgramAccess {
  id: string;
  ownerId: string;
  kind: string;
  canEdit: boolean;
  isOwner: boolean;
  prescribed: boolean; // feito por um coach (autor ≠ dono)
  coachAuthor: boolean; // quem vê é o coach que fez este programa (rascunhos, envios, biblioteca)
}

export async function programAccess(uid: string, programId: string): Promise<ProgramAccess | null> {
  const p = await db.fitnessProgram.findUnique({ where: { id: programId }, select: programSelect });
  if (!p) return null;
  const [link, ownerLink] = await Promise.all([linkFor(p), ownerLinkFor(uid, p)]);
  if (!canViewProgram(uid, p, link, ownerLink)) return null;
  return {
    id: p.id,
    ownerId: p.userId,
    kind: p.kind,
    canEdit: canEditProgram(uid, p, link, ownerLink),
    isOwner: p.userId === uid,
    prescribed: (p.authorId ?? p.userId) !== p.userId,
    coachAuthor: p.userId !== uid && !!p.coachLinkId && (p.authorId ?? p.userId) === uid,
  };
}

/** Programa editável por `uid`, ou null. */
export async function editableProgram(uid: string, programId: string): Promise<ProgramAccess | null> {
  const a = await programAccess(uid, programId);
  return a?.canEdit ? a : null;
}

/** Treino editável (pelo programa a que pertence). */
export async function editableWorkout(uid: string, workoutId: string): Promise<(ProgramAccess & { workoutId: string }) | null> {
  const w = await db.fitnessWorkout.findUnique({ where: { id: workoutId }, select: { id: true, programId: true } });
  if (!w) return null;
  const a = await editableProgram(uid, w.programId);
  return a ? { ...a, workoutId: w.id } : null;
}

/** Item editável (pelo treino e programa). */
export async function editableItem(uid: string, itemId: string): Promise<(ProgramAccess & { itemId: string; exerciseId: string; workoutId: string }) | null> {
  const it = await db.workoutItem.findUnique({ where: { id: itemId }, select: { id: true, exerciseId: true, workout: { select: { id: true, programId: true } } } });
  if (!it) return null;
  const a = await editableProgram(uid, it.workout.programId);
  return a ? { ...a, itemId: it.id, exerciseId: it.exerciseId, workoutId: it.workout.id } : null;
}

/** Acesso pelo treino (para a página do treino). */
export async function workoutAccess(uid: string, workoutId: string): Promise<ProgramAccess | null> {
  const w = await db.fitnessWorkout.findUnique({ where: { id: workoutId }, select: { programId: true } });
  return w ? programAccess(uid, w.programId) : null;
}
