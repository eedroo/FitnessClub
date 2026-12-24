import 'server-only';
import { db } from '@/lib/db';
import { fromDbDate, type DateISO } from '@/lib/dates';
import { displayName } from './notify';
import { exerciseName, type ExerciseNames } from '@/lib/fitness/library';
import { intlLocale, type AppLocale } from '@/i18n/locales';
import { formatGramsAsKg } from '@/lib/weight';
import { threadSetsLine } from './session-thread';

/** Comentário do coach por ver (o mais antigo dos últimos 14 dias, com o vínculo ativo): abre o pop-up no app (R34). */
export interface NewCoachComment {
  id: string;
  text: string;
  coachName: string;
  workout: string | null; // null = treino livre
  date: DateISO;
  sessionId: string;
  linkId: string;
  more: number; // outros comentários por ver, além deste
  /** R55: exercício ligado ao comentário, com as séries desse treino («Agachamento, 8 · 8 · 8 × 100 kg»). */
  exercise: string | null;
}

export async function newCoachComment(userId: string, locale: AppLocale = 'pt-PT'): Promise<NewCoachComment | null> {
  const where = { seenAt: null, session: { userId }, link: { studentId: userId, status: 'ACTIVE' as const }, createdAt: { gte: new Date(Date.now() - 14 * 86_400_000) } };
  const c = await db.coachComment.findFirst({
    where,
    orderBy: { createdAt: 'asc' },
    select: { id: true, text: true, linkId: true, exerciseId: true, exercise: { select: { names: true } }, link: { select: { coachId: true } }, session: { select: { id: true, date: true, workout: { select: { name: true } } } } },
  });
  if (!c) return null;
  const [coachName, total, sets] = await Promise.all([
    displayName(c.link.coachId),
    db.coachComment.count({ where }),
    c.exerciseId ? db.sessionSet.findMany({ where: { sessionId: c.session.id, exerciseId: c.exerciseId }, orderBy: { order: 'asc' }, select: { reps: true, weightGrams: true, durationSec: true } }) : Promise.resolve([]),
  ]);
  const kg = (g: number) => formatGramsAsKg(g, intlLocale(locale));
  const exercise = c.exercise ? `${exerciseName(c.exercise.names as ExerciseNames, locale)}, ${threadSetsLine(sets, kg)}` : null;
  return { exercise, id: c.id, text: c.text, coachName, workout: c.session.workout?.name ?? null, date: fromDbDate(c.session.date), sessionId: c.session.id, linkId: c.linkId, more: total - 1 };
}
