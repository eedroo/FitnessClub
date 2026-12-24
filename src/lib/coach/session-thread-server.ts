import 'server-only';
import { db } from '@/lib/db';
import { fromDbDate, type DateISO } from '@/lib/dates';
import type { AppLocale } from '@/i18n/locales';
import { exerciseName, type ExerciseNames } from '@/lib/fitness/library';
import { displayName } from './notify';
import { mergeThread, threadAccess, type LinkInfo, type ThreadItem, type ThreadRole } from './session-thread';

export interface ThreadExercise {
  id: string;
  name: string;
  sets: { reps: number | null; weightGrams: number | null; durationSec: number | null }[];
}

export interface SessionThread {
  role: ThreadRole;
  canWrite: boolean;
  sessionId: string;
  ownerId: string;
  linkId: string;
  coachId: string;
  coachName: string;
  studentName: string;
  workout: string | null;
  date: DateISO;
  totals: { sets: number; volumeGrams: number; reps: number; durationSec: number | null };
  exercises: ThreadExercise[];
  items: ThreadItem[];
  lastCommentId: string | null;
  /** O vínculo do coach com o aluno está ativo (a ficha e a sessão completa abrem). */
  linkActive: boolean;
}

/**
 * R55 — A conversa de um treino, com a verificação de acesso no servidor (só o dono do treino e o coach do vínculo).
 * Número fixo de consultas: sessão com séries, vínculo(s), comentários, respostas e nomes dos exercícios.
 */
export async function getSessionThread(viewerId: string, sessionId: string, locale: AppLocale): Promise<SessionThread | null> {
  const s = await db.fitnessSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      userId: true,
      date: true,
      startedAt: true,
      endedAt: true,
      workout: { select: { name: true } },
      sets: { orderBy: { order: 'asc' }, select: { exerciseId: true, reps: true, weightGrams: true, durationSec: true } },
    },
  });
  if (!s || !s.endedAt) return null;
  const comments = await db.coachComment.findMany({
    where: { sessionId: s.id },
    orderBy: { createdAt: 'asc' },
    select: { id: true, text: true, createdAt: true, exerciseId: true, link: { select: { id: true, coachId: true, studentId: true, status: true } } },
  });
  let link: LinkInfo | null = null;
  if (viewerId === s.userId) {
    const l = comments.at(-1)?.link;
    link = l ? { id: l.id, coachId: l.coachId, studentId: l.studentId, active: l.status === 'ACTIVE' } : null;
  } else {
    // O coach: o vínculo dele com este aluno (o ativo, senão o mais recente que comentou este treino).
    const l =
      (await db.coachLink.findFirst({ where: { coachId: viewerId, studentId: s.userId, status: 'ACTIVE', consentAt: { not: null } }, select: { id: true, coachId: true, studentId: true, status: true } })) ??
      comments.filter((c) => c.link.coachId === viewerId).at(-1)?.link ??
      null;
    link = l ? { id: l.id, coachId: l.coachId, studentId: l.studentId, active: l.status === 'ACTIVE' } : null;
  }
  const mine = viewerId === s.userId ? comments : comments.filter((c) => c.link.coachId === viewerId);
  const access = threadAccess({ viewerId, ownerId: s.userId, link, comments: mine.length });
  if (!access || !link) return null;
  const replies = mine.length
    ? await db.coachMessage.findMany({ where: { commentId: { in: mine.map((c) => c.id) }, hiddenAt: null }, select: { id: true, text: true, createdAt: true, commentId: true } })
    : [];
  const exIds = [...new Set(s.sets.map((x) => x.exerciseId))];
  const [rows, coachName, studentName] = await Promise.all([
    exIds.length ? db.exercise.findMany({ where: { id: { in: exIds } }, select: { id: true, names: true } }) : Promise.resolve([]),
    displayName(link.coachId),
    displayName(s.userId),
  ]);
  const names = new Map(rows.map((r) => [r.id, exerciseName(r.names as ExerciseNames, locale)]));
  const exercises = exIds.map((id) => ({ id, name: names.get(id) ?? id, sets: s.sets.filter((x) => x.exerciseId === id) }));
  const totals = s.sets.reduce(
    (t, x) => ({ ...t, sets: t.sets + 1, reps: t.reps + (x.reps ?? 0), volumeGrams: t.volumeGrams + (x.reps ?? 0) * (x.weightGrams ?? 0) }),
    { sets: 0, reps: 0, volumeGrams: 0, durationSec: Math.round((s.endedAt.getTime() - s.startedAt.getTime()) / 1000) as number | null },
  );
  return {
    ...access,
    sessionId: s.id,
    ownerId: s.userId,
    linkId: link.id,
    coachId: link.coachId,
    coachName,
    studentName,
    workout: s.workout?.name ?? null,
    date: fromDbDate(s.date),
    totals,
    exercises,
    items: mergeThread(
      mine.map((c) => ({ id: c.id, text: c.text, at: c.createdAt, exerciseId: c.exerciseId })),
      replies.map((r) => ({ id: r.id, text: r.text, at: r.createdAt, commentId: r.commentId! })),
    ),
    lastCommentId: mine.at(-1)?.id ?? null,
    linkActive: link.active,
  };
}

/** Abrir a conversa marca como lidos os comentários (aluno) ou as respostas (coach) deste treino; o contador das Mensagens baixa. */
export async function markThreadRead(t: SessionThread, viewerId: string): Promise<boolean> {
  if (t.role === 'student') {
    const { count } = await db.coachComment.updateMany({ where: { sessionId: t.sessionId, seenAt: null, link: { studentId: viewerId } }, data: { seenAt: new Date() } });
    return count > 0;
  }
  const ids = t.items.filter((i) => i.kind === 'comment').map((i) => i.id);
  if (!ids.length) return false;
  const { count } = await db.coachMessage.updateMany({ where: { commentId: { in: ids }, senderId: { not: viewerId }, readAt: null }, data: { readAt: new Date() } });
  return count > 0;
}

/** Quantas mensagens tem a conversa (comentários + respostas visíveis) e se há comentários por ver — para o resumo da sessão. */
export async function threadCount(sessionId: string): Promise<{ total: number; unseen: number }> {
  const comments = await db.coachComment.findMany({ where: { sessionId }, select: { id: true, seenAt: true } });
  if (!comments.length) return { total: 0, unseen: 0 };
  const replies = await db.coachMessage.count({ where: { commentId: { in: comments.map((c) => c.id) }, hiddenAt: null, text: { not: null } } });
  return { total: comments.length + replies, unseen: comments.filter((c) => !c.seenAt).length };
}
