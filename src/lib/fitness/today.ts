import type { DateISO } from '@/lib/dates';
import { nextWorkouts, plannedOn, upcomingDays, type WeekPlanRow } from '@/lib/coach/week-plan';
import { MUSCLE_MAP, type MapMuscle } from '@/lib/body/muscles';

/**
 * O treino do dia (puro, testado). Usado pelo Hoje do atleta e pela área do coach (`upcomingWorkouts`), para os dois
 * verem sempre o mesmo treino no mesmo dia. «Hoje» chega já calculado no fuso da pessoa (`todayInTz`).
 */

export interface PlanProgram {
  id: string;
  /** Vínculo do coach que o enviou (null = programa da própria pessoa). */
  coachLinkId: string | null;
  sentAt: Date | null;
  createdAt: Date;
  /** Treinos por ordem, já sem arquivados. */
  workouts: { id: string }[];
}

const newest = (a: PlanProgram, b: PlanProgram) => (b.sentAt ?? b.createdAt).getTime() - (a.sentAt ?? a.createdAt).getTime();

/** Último programa enviado pelo coach deste vínculo (com treinos). Rascunhos, arquivados e biblioteca já vêm fora. */
export function coachProgramOf<P extends PlanProgram>(programs: P[], linkId: string): P | null {
  return programs.filter((p) => p.coachLinkId === linkId && p.workouts.length).sort(newest)[0] ?? null;
}

/**
 * Programa do dia: com coach ativo, o último que ele enviou; sem coach (ou se ele ainda não enviou nenhum), o do
 * último treino feito e, se nunca treinou, o mais recente. Só programas com treinos.
 */
export function pickProgram<P extends PlanProgram>(i: { programs: P[]; activeLinkId: string | null; lastSessionProgramId: string | null }): P | null {
  const usable = i.programs.filter((p) => p.workouts.length);
  if (i.activeLinkId) {
    const c = coachProgramOf(usable, i.activeLinkId);
    if (c) return c;
  }
  const last = i.lastSessionProgramId ? usable.find((p) => p.id === i.lastSessionProgramId) : undefined;
  return last ?? [...usable].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0] ?? null;
}

export interface Rotation {
  /** Hoje é dia planeado (plano da semana do coach, dias habituais do vínculo ou os dias do perfil). */
  plannedToday: boolean;
  /** Treino de hoje: planeado e ainda por fazer. */
  today: string | null;
  /** O treino seguinte que ainda não é o de hoje (o próximo a fazer depois de hoje, ou já, num dia de descanso). */
  following: string | null;
  /** Próximos dias planeados (de amanhã até `days`), cada um com o treino da rotação. */
  upcoming: { date: DateISO; confirmed: boolean; workoutId: string | null }[];
}

/**
 * Rotação: depois do último treino feito do programa vem o seguinte pela ordem (`nextWorkouts`). Treinar num dia
 * que não estava planeado não muda os dias: só avança a rotação.
 */
export function rotation(i: {
  today: DateISO;
  order: string[];
  lastWorkoutId: string | null;
  plannedDays: number[];
  weekPlans?: WeekPlanRow[];
  trainedToday: boolean;
  days?: number;
}): Rotation {
  const plans = i.weekPlans ?? [];
  const plannedToday = plannedOn(i.today, i.plannedDays, plans).planned;
  const upcoming = upcomingDays(i.today, i.plannedDays, plans, i.days ?? 7);
  const skip = plannedToday && !i.trainedToday ? 1 : 0;
  const all = nextWorkouts(i.order, i.lastWorkoutId, upcoming.length + skip + 1);
  return {
    plannedToday,
    today: skip ? (all[0] ?? null) : null,
    following: all[skip] ?? null,
    upcoming: upcoming.map((u, k) => ({ ...u, workoutId: all[skip + k] ?? null })),
  };
}

/** O que o Hoje mostra, por ordem de prioridade. */
export type TodayState = 'in-progress' | 'done' | 'planned' | 'rest' | 'no-days' | 'no-program';

export interface TodayPlan {
  state: TodayState;
  /** Treino do cartão: o de hoje (planeado) ou o próximo da rotação (descanso, sem dias, depois do treino). */
  workoutId: string | null;
  /** Dia do próximo treino planeado (descanso e depois do treino); null sem dias definidos. */
  nextDate: DateISO | null;
}

export function todayPlan(i: {
  today: DateISO;
  program: { workouts: { id: string }[] } | null;
  lastWorkoutId: string | null;
  /** Dias da semana (0 = domingo); vazio = sem dias definidos. */
  plannedDays: number[];
  weekPlans?: WeekPlanRow[];
  activeSession: boolean;
  trainedToday: boolean;
}): TodayPlan {
  const order = i.program?.workouts.map((w) => w.id) ?? [];
  const rot = rotation({ today: i.today, order, lastWorkoutId: i.lastWorkoutId, plannedDays: i.plannedDays, weekPlans: i.weekPlans, trainedToday: i.trainedToday });
  const hasDays = i.plannedDays.length > 0 || (i.weekPlans ?? []).some((p) => p.answeredAt && p.days.length);
  const nextDate = rot.upcoming[0]?.date ?? null;
  if (i.activeSession) return { state: 'in-progress', workoutId: null, nextDate };
  if (i.trainedToday) return { state: 'done', workoutId: rot.following, nextDate };
  if (!order.length) return { state: 'no-program', workoutId: null, nextDate: null };
  if (!hasDays) return { state: 'no-days', workoutId: rot.following, nextDate: null };
  if (rot.today) return { state: 'planned', workoutId: rot.today, nextDate };
  return { state: 'rest', workoutId: rot.following, nextDate };
}

/** Grupos do cartão de recuperação (nomes curtos, como no ginásio), a partir das partes do mapa muscular. */
export type RecoveryGroup = 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'glutes' | 'core';

const GROUP_OF: Record<MapMuscle, RecoveryGroup> = {
  chest: 'chest',
  trapezius: 'back',
  'upper-back': 'back',
  'lower-back': 'back',
  'front-deltoids': 'shoulders',
  'back-deltoids': 'shoulders',
  biceps: 'arms',
  triceps: 'arms',
  forearm: 'arms',
  quadriceps: 'legs',
  hamstring: 'legs',
  calves: 'legs',
  adductor: 'legs',
  abductors: 'legs',
  gluteal: 'glutes',
  abs: 'core',
  obliques: 'core',
  neck: 'back',
};

/** Grupos trabalhados por um treino, pela ordem em que aparecem (músculos primários), até `max`. */
export function workoutGroups(exercises: { primaryMuscles: string[] }[], max = 3): RecoveryGroup[] {
  const out: RecoveryGroup[] = [];
  for (const e of exercises) {
    for (const m of e.primaryMuscles.flatMap((x) => MUSCLE_MAP[x] ?? [])) {
      const g = GROUP_OF[m];
      if (!out.includes(g)) out.push(g);
      if (out.length >= max) return out;
    }
  }
  return out;
}

/** Recuperação de cada grupo: horas desde a última série (primária) e o estado (< 48 h, 48 a 72 h, depois ou nunca). */
export function groupRecovery(
  groups: RecoveryGroup[],
  sets: { completedAt: Date; primaryMuscles: string[] }[],
  now: Date,
): { group: RecoveryGroup; hours: number | null; level: 'just' | 'mid' | 'rested' }[] {
  return groups.map((group) => {
    let last: Date | null = null;
    for (const s of sets) {
      if (s.primaryMuscles.some((x) => (MUSCLE_MAP[x] ?? []).some((m) => GROUP_OF[m] === group)) && (!last || s.completedAt > last)) last = s.completedAt;
    }
    const hours = last ? Math.max(0, Math.floor((now.getTime() - last.getTime()) / 3_600_000)) : null;
    const level = hours == null || hours > 72 ? 'rested' : hours < 48 ? 'just' : 'mid';
    return { group, hours, level };
  });
}

type SetVals = { reps: number | null; weightGrams: number | null; durationSec: number | null };

export type ExerciseDelta = { kind: 'weight' | 'reps' | 'time'; delta: number } | { kind: 'same' } | { kind: 'new' };

/**
 * Um exercício de hoje contra a última vez (DayComparison): primeiro a carga máxima; com a mesma carga, as repetições
 * a essa carga; exercícios por tempo, a duração somada. Descer não é erro: o ecrã mostra-o em cinza.
 */
export function exerciseDelta(today: SetVals[], previous: SetVals[] | null): ExerciseDelta {
  if (!previous?.length) return { kind: 'new' };
  const top = (s: SetVals[]) => Math.max(0, ...s.map((x) => x.weightGrams ?? 0));
  const t = top(today);
  const p = top(previous);
  if (t > 0 || p > 0) {
    if (t !== p) return { kind: 'weight', delta: t - p };
    const reps = (s: SetVals[]) => s.filter((x) => (x.weightGrams ?? 0) === t).reduce((n, x) => n + (x.reps ?? 0), 0);
    const d = reps(today) - reps(previous);
    return d ? { kind: 'reps', delta: d } : { kind: 'same' };
  }
  const sec = (s: SetVals[]) => s.reduce((n, x) => n + (x.durationSec ?? 0), 0);
  if (sec(today) || sec(previous)) {
    const d = sec(today) - sec(previous);
    return d ? { kind: 'time', delta: d } : { kind: 'same' };
  }
  const reps = (s: SetVals[]) => s.reduce((n, x) => n + (x.reps ?? 0), 0);
  const d = reps(today) - reps(previous);
  return d ? { kind: 'reps', delta: d } : { kind: 'same' };
}
