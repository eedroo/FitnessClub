import 'server-only';
import { cache } from 'react';
import { db } from '@/lib/db';
import { addDays, fromDbDate, toDbDate, todayInTz, type DateISO } from '@/lib/dates';
import { weekStartOf } from '@/lib/weeks';
import type { AppLocale } from '@/i18n/locales';
import { getCoachContext } from '@/lib/coach/server';
import { EXERCISE_VIEW, getActiveSessionBrief, toExerciseView } from './queries';
import { suggestProgression, type ProgressionSuggestion } from './progression';
import { freeWeightLoad } from './load';
import { groupRecovery, pickProgram, todayPlan, workoutGroups, type RecoveryGroup, type TodayState } from './today';

/**
 * Dados do Hoje (`/`). Poucas consultas e estreitas (o Neon tem limite de transferência), sempre na hora: uma cópia
 * guardada mostraria «Começar treino» depois de terminar. As que só servem a uma situação só correm nela.
 */
export interface TodayWorkoutCard {
  id: string;
  name: string;
  exercises: number;
  /** Duração da última vez deste treino (minutos), se houver. */
  aboutMin: number | null;
  /** Sugestão do 1.º exercício com histórico (`suggestProgression`); sem histórico, null. */
  suggestion: { exercise: string; sets: number; reps: number; weightGrams: number | null; kind: ProgressionSuggestion['kind']; gain: { kind: 'kg'; grams: number } | { kind: 'rep' } | null } | null;
  /** Sem sugestão: os primeiros exercícios, para saber o que vem. */
  firstExercises: string[];
}

export interface TodayData {
  today: DateISO;
  state: TodayState;
  /** Tem coach ativo (os dias vêm dele; sem coach, «Escolher os meus dias»). */
  hasCoach: boolean;
  /** Programa do dia (link do próximo treino). */
  programId: string | null;
  card: TodayWorkoutCard | null;
  nextDate: DateISO | null;
  /** Os treinos do programa, para «Trocar treino» e «Treinar na mesma» (o do cartão primeiro). */
  choices: { id: string; name: string }[];
  recovery: { group: RecoveryGroup; hours: number | null; level: 'just' | 'mid' | 'rested' }[];
  active: { workout: string | null; sets: number } | null;
  /** Nome do último treino feito hoje (frase do depois do treino). */
  doneName: string | null;
}

const RECOVERY_WINDOW_MS = 4 * 86_400_000; // depois de 72 h é «descansado»: não é preciso ler mais para trás

/**
 * R50: programa atual e rotação (`pickProgram` + `todayPlan`), partilhados pelo Hoje e por Treinos, para os dois nunca
 * mostrarem treinos diferentes. Em cache por pedido.
 */
export const getCurrentPlan = cache(async (userId: string) => {
  const [user, coach, profile, active] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
    getCoachContext(userId),
    db.trainingProfile.findUnique({ where: { userId }, select: { trainingDays: true } }),
    getActiveSessionBrief(userId),
  ]);
  const today = todayInTz(user?.timezone ?? 'UTC');
  const link = coach.studentLink;
  const [programs, lastSession, todaySessions, weekPlans] = await Promise.all([
    db.fitnessProgram.findMany({
      where: { userId, coachDraft: false, archivedAt: null, library: false },
      select: {
        id: true,
        coachLinkId: true,
        sentAt: true,
        createdAt: true,
        workouts: {
          where: { archivedAt: null },
          orderBy: { order: 'asc' },
          select: {
            id: true,
            name: true,
            items: {
              orderBy: { order: 'asc' },
              select: { targetSets: true, targetRepsMin: true, targetRepsMax: true, exercise: { select: EXERCISE_VIEW } },
            },
          },
        },
      },
    }),
    db.fitnessSession.findFirst({
      where: { userId, endedAt: { not: null }, workoutId: { not: null } },
      orderBy: { startedAt: 'desc' },
      select: { workoutId: true, workout: { select: { programId: true } } },
    }),
    db.fitnessSession.findMany({
      where: { userId, date: toDbDate(today) },
      orderBy: { startedAt: 'asc' },
      select: { id: true, endedAt: true, workout: { select: { name: true } }, _count: { select: { sets: true } } },
    }),
    link
      ? db.coachWeekPlan.findMany({ where: { linkId: link.id, weekStart: { gte: toDbDate(weekStartOf(addDays(today, -1))) } }, select: { weekStart: true, days: true, answeredAt: true } })
      : Promise.resolve([]),
  ]);

  const program = pickProgram({ programs, activeLinkId: link?.id ?? null, lastSessionProgramId: lastSession?.workout?.programId ?? null });
  // Último treino feito deste programa: quase sempre o último de todos; se não, uma consulta só para ele.
  let lastWorkoutId: string | null = null;
  if (program && lastSession?.workout?.programId === program.id) lastWorkoutId = lastSession.workoutId;
  else if (program) {
    const last = await db.fitnessSession.findFirst({
      where: { userId, endedAt: { not: null }, workoutId: { in: program.workouts.map((w) => w.id) } },
      orderBy: { startedAt: 'desc' },
      select: { workoutId: true },
    });
    lastWorkoutId = last?.workoutId ?? null;
  }

  const ended = todaySessions.filter((s) => s.endedAt);
  const plans = weekPlans.map((p) => ({ weekStart: fromDbDate(p.weekStart), days: p.days, answeredAt: p.answeredAt }));
  const plan = todayPlan({
    today,
    program,
    lastWorkoutId,
    plannedDays: link ? link.plannedDays : (profile?.trainingDays ?? []),
    weekPlans: link ? plans : [],
    activeSession: !!active,
    trainedToday: ended.length > 0,
  });

  return { today, link, active, program, plan, todaySessions, ended, lastWorkoutId };
});

export async function getTodayData(userId: string, locale: AppLocale): Promise<TodayData> {
  const { today, link, active, program, plan, todaySessions, ended } = await getCurrentPlan(userId);
  const workout = program?.workouts.find((w) => w.id === plan.workoutId) ?? null;
  const choices = program ? [...(workout ? [workout] : []), ...program.workouts.filter((w) => w.id !== workout?.id)].map((w) => ({ id: w.id, name: w.name })) : [];
  const before = plan.state === 'planned' || plan.state === 'rest' || plan.state === 'no-days';

  // Antes do treino: duração da última vez deste treino, a última vez do 1.º exercício e a recuperação (4 dias).
  const first = workout?.items[0];
  const [lastOfWorkout, firstLast, recentSets] = await Promise.all([
    before && workout
      ? db.fitnessSession.findFirst({ where: { userId, workoutId: workout.id, endedAt: { not: null } }, orderBy: { startedAt: 'desc' }, select: { startedAt: true, endedAt: true } })
      : null,
    before && first
      ? db.sessionSet.findFirst({ where: { userId, exerciseId: first.exercise.id }, orderBy: { completedAt: 'desc' }, select: { sessionId: true, session: { select: { date: true } } } })
      : null,
    before && workout
      ? db.sessionSet.findMany({ where: { userId, completedAt: { gte: new Date(Date.now() - RECOVERY_WINDOW_MS) } }, select: { completedAt: true, exercise: { select: { primaryMuscles: true } } } })
      : [],
  ]);
  const firstSets = firstLast && first
    ? await db.sessionSet.findMany({ where: { sessionId: firstLast.sessionId, exerciseId: first.exercise.id }, orderBy: { order: 'asc' }, select: { reps: true, weightGrams: true, durationSec: true } })
    : null;

  let card: TodayWorkoutCard | null = null;
  if (workout) {
    let suggestion: TodayWorkoutCard['suggestion'] = null;
    if (first && firstLast && firstSets) {
      const ex = toExerciseView(first.exercise, locale);
      const s = suggestProgression({
        measure: ex.measure,
        equipment: ex.equipment,
        load: freeWeightLoad({ id: ex.id, name: ex.nameEn, equipment: ex.equipment, measure: ex.measure }),
        last: { date: fromDbDate(firstLast.session.date), sets: firstSets },
        target: { sets: first.targetSets, repsMin: first.targetRepsMin, repsMax: first.targetRepsMax },
      });
      if (s?.sets.length) {
        const top = Math.max(...s.sets.map((x) => x.weightGrams ?? 0));
        const lastTop = Math.max(0, ...firstSets.map((x) => x.weightGrams ?? 0));
        suggestion = {
          exercise: ex.name,
          sets: s.sets.length,
          reps: s.sets[0]!.reps,
          weightGrams: top || null,
          kind: s.kind,
          gain: s.kind === 'add-weight' && top > lastTop ? { kind: 'kg', grams: top - lastTop } : s.kind === 'add-rep' ? { kind: 'rep' } : null,
        };
      }
    }
    card = {
      id: workout.id,
      name: workout.name,
      exercises: workout.items.length,
      aboutMin: lastOfWorkout?.endedAt ? Math.max(1, Math.round((lastOfWorkout.endedAt.getTime() - lastOfWorkout.startedAt.getTime()) / 60_000)) : null,
      suggestion,
      firstExercises: suggestion ? [] : workout.items.slice(0, 3).map((i) => toExerciseView(i.exercise, locale).name),
    };
  }

  const groups = workout ? workoutGroups(workout.items.map((i) => ({ primaryMuscles: i.exercise.primaryMuscles }))) : [];
  const activeRow = active ? todaySessions.find((s) => s.id === active.id) : null;
  return {
    today,
    state: plan.state,
    hasCoach: !!link,
    programId: program?.id ?? null,
    card,
    nextDate: plan.nextDate,
    choices,
    recovery: before ? groupRecovery(groups, recentSets.map((s) => ({ completedAt: s.completedAt, primaryMuscles: s.exercise.primaryMuscles })), new Date()) : [],
    active: active ? { workout: activeRow?.workout?.name ?? (await activeName(active.id)), sets: activeRow?._count.sets ?? 0 } : null,
    doneName: ended.length ? (ended[ended.length - 1]!.workout?.name ?? null) : null,
  };
}

/** Sessão em curso começada noutro dia (antes da meia-noite): o nome vem à parte. */
async function activeName(id: string): Promise<string | null> {
  return (await db.fitnessSession.findUnique({ where: { id }, select: { workout: { select: { name: true } } } }))?.workout?.name ?? null;
}
