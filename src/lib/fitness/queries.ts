import 'server-only';
import { sessionExerciseOrder } from '@/lib/coach/live';
import type { Exercise, Prisma, WeighInFrequency } from '@prisma/client';
import { unstable_cache } from 'next/cache';
import { db } from '@/lib/db';
import { notifyCoachTrained } from '@/lib/coach/trained';
import { fromDbDate, type DateISO } from '@/lib/dates';
import type { AppLocale } from '@/i18n/locales';
import { exerciseInstructions, exerciseName, type ExerciseNames } from './library';
import { autoEndAt, restFor } from './session';
import { recomputePrs, sessionTotals, type SessionTotals } from './progress';
import type { ActiveSessionView, ExerciseHistoryGroup, ExerciseView, LastPerformance, SessionSetView } from './types';
import { markGameDirty } from '@/lib/gamification/server';

/** Leituras dos treinos. Só lêem (excepto fechar uma sessão esquecida há mais de 6 h). */

export const DEFAULT_PREFS = { defaultRestSec: 90, restAlert: true, keepAwake: true, weighInFrequency: 'OFF' as WeighInFrequency, notifyFriendWorkouts: true, onboardedAt: null as Date | null };

export async function getFitnessPrefs(userId: string) {
  return (await db.fitnessPrefs.findUnique({ where: { userId } })) ?? { userId, ...DEFAULT_PREFS };
}

export const EXERCISE_VIEW = {
  id: true, source: true, names: true, category: true, measure: true, primaryMuscles: true, secondaryMuscles: true,
  equipment: true, images: true,
} as const satisfies Prisma.ExerciseSelect;

type ExerciseViewRow = Prisma.ExerciseGetPayload<{ select: typeof EXERCISE_VIEW }>;

export function toExerciseView(e: ExerciseViewRow, locale: AppLocale): ExerciseView {
  const names = e.names as ExerciseNames;
  return {
    id: e.id,
    source: e.source,
    name: exerciseName(names, locale),
    nameEn: names.en ?? exerciseName(names, locale),
    category: e.category,
    measure: e.measure,
    primaryMuscles: e.primaryMuscles,
    secondaryMuscles: e.secondaryMuscles,
    equipment: e.equipment,
    thumb: e.images[0] ?? null,
  };
}

/** Exercícios que a pessoa pode usar: a biblioteca e os seus (sem os arquivados). */
const visibleTo = (userId: string): Prisma.ExerciseWhereInput => ({
  archivedAt: null,
  OR: [{ source: 'LIBRARY' }, { ownerId: userId }],
});

/**
 * A biblioteca (~900 exercícios) só muda com o seed de um deploy: fica na cache de dados do servidor (1 dia; cada
 * deploy começa com a cache vazia) em vez de ir à base em cada página. Antes, a página do treino em curso puxava-a
 * depois de cada série — a maior parte da transferência de dados do Neon. Ao mudar os textos da biblioteca (traduções),
 * subir a versão da chave: aparecem logo no deploy, mesmo que a cache antiga tenha sobrevivido.
 */
const libraryRows = unstable_cache(
  () => db.exercise.findMany({ where: { source: 'LIBRARY', archivedAt: null }, select: EXERCISE_VIEW }),
  ['library-exercises-v2'],
  { revalidate: 86_400 },
);

export async function listExercises(userId: string, locale: AppLocale): Promise<ExerciseView[]> {
  // Da base, só os exercícios próprios da pessoa (poucos); a biblioteca vem da cache.
  const [library, own] = await Promise.all([
    libraryRows(),
    db.exercise.findMany({ where: { ownerId: userId, archivedAt: null }, select: EXERCISE_VIEW }),
  ]);
  return [...library, ...own].map((r) => toExerciseView(r, locale)).sort((a, b) => a.name.localeCompare(b.name, locale));
}

export async function countCustomExercises(userId: string): Promise<number> {
  return db.exercise.count({ where: { ownerId: userId, archivedAt: null } });
}

/** O exercício existe e a pessoa pode usá-lo. */
export async function usableExercise(userId: string, id: string): Promise<Exercise | null> {
  return db.exercise.findFirst({ where: { id, ...visibleTo(userId) } });
}

// ─── Programas e treinos ──────────────────────────────────────────────────────────────────────────

export async function listPrograms(userId: string) {
  const rows = await db.fitnessProgram.findMany({
    where: { userId, archivedAt: null, coachDraft: false, library: false },
    orderBy: { order: 'asc' },
    select: { id: true, name: true, description: true, kind: true, _count: { select: { workouts: { where: { archivedAt: null } } } } },
  });
  return rows.map((r) => ({ id: r.id, name: r.name, description: r.description, kind: r.kind, workouts: r._count.workouts }));
}

/** `includeDraft`: o coach a rever o rascunho (o acesso já foi verificado com `programAccess`). */
export async function getProgram(userId: string, id: string, opts: { includeDraft?: boolean } = {}) {
  const p = await db.fitnessProgram.findFirst({
    where: { id, userId, archivedAt: null, ...(opts.includeDraft ? {} : { coachDraft: false }) },
    select: {
      id: true, name: true, description: true, kind: true, notes: true, notesByAi: true, ownerCanEdit: true, authorId: true, coachDraft: true, sentAt: true, guide: true, library: true, level: true, reviewAt: true,
      workouts: {
        where: { archivedAt: null },
        orderBy: { order: 'asc' },
        select: { id: true, name: true, notes: true, _count: { select: { items: true } } },
      },
    },
  });
  if (!p) return null;
  return { ...p, reviewAt: p.reviewAt ? fromDbDate(p.reviewAt) : null, workouts: p.workouts.map((w) => ({ id: w.id, name: w.name, notes: w.notes, items: w._count.items })) };
}

/** Último dia em que cada exercício foi feito (para "última vez há 3 sem."). */
async function lastDoneDates(userId: string, exerciseIds: string[]): Promise<Map<string, Date>> {
  if (!exerciseIds.length) return new Map();
  const rows = await db.sessionSet.groupBy({
    by: ['exerciseId'],
    where: { userId, exerciseId: { in: exerciseIds } },
    _max: { completedAt: true },
  });
  return new Map(rows.filter((r) => r._max.completedAt).map((r) => [r.exerciseId, r._max.completedAt!]));
}

/**
 * R52 — Última vez de cada exercício: o dia (no fuso da pessoa, o da sessão) e a carga mais alta dessa sessão. Sempre
 * três consultas, seja qual for o número de exercícios (nunca uma por exercício).
 */
async function lastLoads(userId: string, exerciseIds: string[]): Promise<Map<string, { at: Date; date: DateISO; weightGrams: number | null }>> {
  const out = new Map<string, { at: Date; date: DateISO; weightGrams: number | null }>();
  const dates = await lastDoneDates(userId, exerciseIds);
  if (!dates.size) return out;
  const latest = await db.sessionSet.findMany({
    where: { userId, OR: [...dates].map(([exerciseId, completedAt]) => ({ exerciseId, completedAt })) },
    select: { exerciseId: true, sessionId: true, session: { select: { date: true } } },
  });
  const sessionOf = new Map(latest.map((l) => [l.exerciseId, l]));
  const sets = await db.sessionSet.findMany({
    where: { userId, OR: [...sessionOf.values()].map((l) => ({ sessionId: l.sessionId, exerciseId: l.exerciseId })) },
    select: { exerciseId: true, weightGrams: true },
  });
  for (const [exerciseId, at] of dates) {
    const l = sessionOf.get(exerciseId);
    if (!l) continue;
    const w = sets.filter((x) => x.exerciseId === exerciseId && x.weightGrams != null).map((x) => x.weightGrams!);
    out.set(exerciseId, { at, date: fromDbDate(l.session.date), weightGrams: w.length ? Math.max(...w) : null });
  }
  return out;
}

/** R52 — As últimas três sessões terminadas de um treino (para o tempo do treino, `workoutMinutes`). Uma consulta. */
export async function recentWorkoutSessions(userId: string, workoutId: string) {
  return db.fitnessSession.findMany({
    where: { userId, workoutId, endedAt: { not: null } },
    orderBy: { startedAt: 'desc' },
    take: 3,
    select: { startedAt: true, endedAt: true },
  });
}

export async function getWorkout(userId: string, id: string, locale: AppLocale, opts: { includeDraft?: boolean } = {}) {
  const [w, prefs] = await Promise.all([
    db.fitnessWorkout.findFirst({
      where: { id, userId, archivedAt: null, program: { archivedAt: null, ...(opts.includeDraft ? {} : { coachDraft: false }) } },
      select: {
        id: true, name: true, notes: true, notesByAi: true, programId: true, program: { select: { name: true, kind: true, ownerCanEdit: true } },
        items: { orderBy: { order: 'asc' }, include: { exercise: { select: { ...EXERCISE_VIEW, defaultRestSec: true } } } },
      },
    }),
    getFitnessPrefs(userId),
  ]);
  if (!w) return null;
  const [last, exNotes] = await Promise.all([
    lastLoads(userId, w.items.map((i) => i.exerciseId)),
    db.exerciseNote.findMany({ where: { userId, exerciseId: { in: w.items.map((i) => i.exerciseId) } }, select: { exerciseId: true, text: true } }),
  ]);
  const noteOf = new Map(exNotes.map((n) => [n.exerciseId, n.text]));
  return {
    id: w.id,
    name: w.name,
    notes: w.notes,
    notesByAi: w.notesByAi,
    programId: w.programId,
    programName: w.program.name,
    readOnly: !w.program.ownerCanEdit, // prescrito pelo coach: o aluno usa, não edita
    items: w.items.map((i) => ({
      id: i.id,
      exercise: toExerciseView(i.exercise, locale),
      targetSets: i.targetSets,
      targetRepsMin: i.targetRepsMin,
      targetRepsMax: i.targetRepsMax,
      targetSec: i.targetSec,
      restSec: restFor(i, i.exercise, prefs),
      customRest: i.restSec,
      // A nota do exercício (uma só, da pessoa ou da IA): a mesma da página do exercício.
      // A dica do coach (no item) vem primeiro; senão a nota pessoal.
      notes: i.notes ?? noteOf.get(i.exerciseId) ?? null,
      itemNote: i.notes,
      // Porquê da IA para este exercício: só na vista do coach (o aluno nunca recebe o campo).
      coachWhy: opts.includeDraft ? i.coachWhy : null,
      lastDoneAt: last.get(i.exerciseId)?.at.toISOString() ?? null,
      lastDate: last.get(i.exerciseId)?.date ?? null,
      lastWeightGrams: last.get(i.exerciseId)?.weightGrams ?? null,
    })),
  };
}

// ─── Sessões ──────────────────────────────────────────────────────────────────────────────────────

/** Fecha uma sessão aberta há mais de 6 h na hora da última série. Devolve `true` se fechou. */
async function closeIfStale(s: { id: string; startedAt: Date }, now: Date): Promise<boolean> {
  const lastSet = await db.sessionSet.findFirst({ where: { sessionId: s.id }, orderBy: { completedAt: 'desc' }, select: { completedAt: true } });
  const end = autoEndAt({ startedAt: s.startedAt, lastSetAt: lastSet?.completedAt ?? null, now });
  if (!end) return false;
  await db.fitnessSession.update({ where: { id: s.id }, data: { endedAt: end, restEndsAt: null } });
  const owner = await db.fitnessSession.findUnique({ where: { id: s.id }, select: { userId: true } });
  if (owner) {
    await markGameDirty(owner.userId);
    // R36: o treino fechou sozinho (a pessoa esqueceu-se de terminar): o coach também fica a saber.
    await notifyCoachTrained(owner.userId, s.id).catch(() => false);
  }
  return true;
}

/** A sessão activa (só o essencial: pílula e "Começar treino"). */
export async function getActiveSessionBrief(userId: string): Promise<{ id: string; startedAt: string } | null> {
  const s = await db.fitnessSession.findFirst({ where: { userId, endedAt: null }, orderBy: { startedAt: 'desc' }, select: { id: true, startedAt: true } });
  if (!s || (await closeIfStale(s, new Date()))) return null;
  return { id: s.id, startedAt: s.startedAt.toISOString() };
}

/** Última vez que o exercício foi feito antes desta sessão (as séries por ordem). */
async function lastPerformances(userId: string, exerciseIds: string[], excludeSessionId: string): Promise<Map<string, LastPerformance>> {
  const out = new Map<string, LastPerformance>();
  await Promise.all(
    exerciseIds.map(async (exerciseId) => {
      const latest = await db.sessionSet.findFirst({
        where: { userId, exerciseId, sessionId: { not: excludeSessionId } },
        orderBy: { completedAt: 'desc' },
        select: { sessionId: true, session: { select: { date: true } } },
      });
      if (!latest) return;
      const sets = await db.sessionSet.findMany({
        where: { sessionId: latest.sessionId, exerciseId },
        orderBy: { order: 'asc' },
        select: { reps: true, weightGrams: true, durationSec: true },
      });
      out.set(exerciseId, { date: fromDbDate(latest.session.date), sets });
    }),
  );
  return out;
}

const setView = (s: { id: string; order: number; reps: number | null; weightGrams: number | null; durationSec: number | null; completedAt: Date; prKinds: string[] }): SessionSetView => ({
  id: s.id,
  order: s.order,
  reps: s.reps,
  weightGrams: s.weightGrams,
  durationSec: s.durationSec,
  completedAt: s.completedAt.toISOString(),
  prKinds: s.prKinds,
});

/**
 * recalcula os recordes de um exercício da pessoa (`recomputePrs`) e grava só as séries que mudaram.
 * Corre depois de registar (uma série enviada tarde pela fila pode mudar as seguintes), editar ou apagar.
 */
export async function recomputeExercisePrs(userId: string, exerciseId: string): Promise<Record<string, string[]>> {
  const sets = await db.sessionSet.findMany({
    where: { userId, exerciseId },
    select: { id: true, completedAt: true, reps: true, weightGrams: true, prKinds: true },
  });
  const next = recomputePrs(sets);
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
  const changed = sets.filter((s) => !same(s.prKinds, next[s.id] ?? []));
  if (changed.length) {
    await db.$transaction(changed.map((s) => db.sessionSet.update({ where: { id: s.id }, data: { prKinds: next[s.id] ?? [] } })));
    await markGameDirty(userId);
  }
  return next;
}

export async function getActiveSession(userId: string, locale: AppLocale): Promise<ActiveSessionView | null> {
  const s = await db.fitnessSession.findFirst({
    where: { userId, endedAt: null },
    orderBy: { startedAt: 'desc' },
    include: {
      workout: { select: { name: true, items: { orderBy: { order: 'asc' } } } },
      sets: { orderBy: [{ completedAt: 'asc' }] },
    },
  });
  if (!s || (await closeIfStale(s, new Date()))) return null;

  // Ordem: itens do treino, depois os acrescentados na sessão, depois qualquer outro com séries.
  const items = s.workout?.items ?? [];
  // R76: a mesma regra garante que retirar ou trocar um exercício do treino a meio não esconde as séries feitas.
  const ids = sessionExerciseOrder(items.map((i) => i.exerciseId), s.extraExercises, s.sets.map((x) => x.exerciseId));
  const [exercises, prefs, last, notes] = await Promise.all([
    db.exercise.findMany({ where: { id: { in: ids } }, select: { ...EXERCISE_VIEW, defaultRestSec: true } }),
    getFitnessPrefs(userId),
    lastPerformances(userId, ids, s.id),
    db.exerciseNote.findMany({ where: { userId, exerciseId: { in: ids } }, select: { exerciseId: true, text: true } }),
  ]);
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const itemById = new Map(items.map((i) => [i.exerciseId, i]));

  return {
    id: s.id,
    workoutId: s.workoutId,
    workoutName: s.workout?.name ?? null,
    startedAt: s.startedAt.toISOString(),
    restEndsAt: s.restEndsAt?.toISOString() ?? null,
    restExerciseId: s.restExerciseId,
    notes: s.notes,
    items: ids.flatMap((id) => {
      const ex = byId.get(id);
      if (!ex) return [];
      const item = itemById.get(id) ?? null;
      return [
        {
          exercise: toExerciseView(ex, locale),
          target: {
            sets: item?.targetSets ?? null,
            repsMin: item?.targetRepsMin ?? null,
            repsMax: item?.targetRepsMax ?? null,
            sec: item?.targetSec ?? null,
            restSec: restFor(item, ex, prefs),
          },
          doneSets: s.sets.filter((x) => x.exerciseId === id).map(setView),
          last: last.get(id) ?? null,
          note: notes.find((n) => n.exerciseId === id)?.text ?? null,
        },
      ];
    }),
  };
}

export interface SessionListItem {
  id: string;
  name: string | null;
  date: DateISO;
  startedAt: string;
  durationSec: number;
  sets: number;
}

/** Sessões terminadas, mais recentes primeiro (a página agrupa por mês). */
export async function listSessions(userId: string, take = 200): Promise<SessionListItem[]> {
  const rows = await db.fitnessSession.findMany({
    where: { userId, endedAt: { not: null } },
    orderBy: [{ date: 'desc' }, { startedAt: 'desc' }],
    take,
    select: { id: true, date: true, startedAt: true, endedAt: true, workout: { select: { name: true } }, _count: { select: { sets: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.workout?.name ?? null,
    date: fromDbDate(r.date),
    startedAt: r.startedAt.toISOString(),
    durationSec: Math.round((r.endedAt!.getTime() - r.startedAt.getTime()) / 1000),
    sets: r._count.sets,
  }));
}

/** R53 — Totais de cada mês, agregados na base de dados (não dependem das linhas que a lista carrega). */
export async function monthAggregates(userId: string): Promise<{ sessions: { month: string; count: number; sec: number }[]; activities: { month: string; count: number; sec: number }[] }> {
  const [s, a] = await Promise.all([
    db.$queryRaw<{ month: string; count: bigint; sec: number | null }[]>`
      select to_char("date", 'YYYY-MM') as month, count(*) as count,
             coalesce(sum(extract(epoch from ("endedAt" - "startedAt"))), 0)::float as sec
      from "FitnessSession" where "userId" = ${userId} and "endedAt" is not null group by 1`,
    db.$queryRaw<{ month: string; count: bigint; sec: number | null }[]>`
      select to_char("date", 'YYYY-MM') as month, count(*) as count, coalesce(sum("durationSec"), 0)::float as sec
      from "Activity" where "userId" = ${userId} group by 1`,
  ]);
  const map = (rows: { month: string; count: bigint; sec: number | null }[]) => rows.map((r) => ({ month: r.month, count: Number(r.count), sec: Math.round(Number(r.sec ?? 0)) }));
  return { sessions: map(s), activities: map(a) };
}

/** R53 — Recordes por sessão (o troféu da lista): uma consulta agrupada para as sessões à vista. */
export async function sessionPrCounts(sessionIds: string[]): Promise<Record<string, number>> {
  if (!sessionIds.length) return {};
  const rows = await db.sessionSet.groupBy({ by: ['sessionId'], where: { sessionId: { in: sessionIds }, NOT: { prKinds: { isEmpty: true } } }, _count: { _all: true } });
  return Object.fromEntries(rows.map((r) => [r.sessionId, r._count._all]));
}

export interface SessionSummary {
  id: string;
  name: string | null;
  date: DateISO;
  startedAt: string;
  durationSec: number;
  exercises: number;
  sets: number;
  reps: number;
  volumeGrams: number; // kg × reps, em gramas
  avgRestSec: number | null;
  /** Totais desta sessão e da anterior do mesmo treino (treino livre: a anterior também livre). */
  totals: SessionTotals;
  previous: { id: string; date: DateISO; totals: SessionTotals } | null;
  /** Por exercício: as séries desta sessão e as da última vez que foi feito antes dela. */
  byExercise: { exercise: ExerciseView; sets: SessionSetView[]; previous: { date: DateISO; sets: SetValuesView[] } | null }[];
}

type SetValuesView = { reps: number | null; weightGrams: number | null; durationSec: number | null };

const nn = (s: SetValuesView) => ({ reps: s.reps ?? undefined, weightGrams: s.weightGrams ?? undefined, durationSec: s.durationSec ?? undefined });

/**
 * A sessão anterior do mesmo treino (treino livre: a anterior também livre), terminada e com séries: é contra ela que
 * se compara uma sessão (no resumo e na tab Dia).
 */
export async function previousSessionOf(userId: string, s: { id: string; workoutId: string | null; startedAt: Date }) {
  const prev = await db.fitnessSession.findFirst({
    where: { userId, id: { not: s.id }, endedAt: { not: null }, startedAt: { lt: s.startedAt }, workoutId: s.workoutId, sets: { some: {} } },
    orderBy: { startedAt: 'desc' },
    select: { id: true, date: true, startedAt: true, endedAt: true, sets: { select: { reps: true, weightGrams: true, durationSec: true } } },
  });
  return prev
    ? {
        id: prev.id,
        date: fromDbDate(prev.date),
        totals: sessionTotals(prev.sets.map(nn)),
        durationSec: prev.endedAt ? Math.round((prev.endedAt.getTime() - prev.startedAt.getTime()) / 1000) : null,
      }
    : null;
}

/** Última vez de cada exercício antes de `before` (as séries dessa sessão). */
export async function previousByExercise(userId: string, exerciseIds: string[], before: Date) {
  const out = new Map<string, { date: DateISO; sessionId: string; sets: SetValuesView[] }>();
  if (!exerciseIds.length) return out;
  const rows = await db.sessionSet.findMany({
    where: { userId, exerciseId: { in: exerciseIds }, completedAt: { lt: before } },
    orderBy: { completedAt: 'desc' },
    take: 400,
    select: { exerciseId: true, sessionId: true, reps: true, weightGrams: true, durationSec: true, session: { select: { date: true } } },
  });
  for (const r of rows) {
    const g = out.get(r.exerciseId);
    if (!g) out.set(r.exerciseId, { date: fromDbDate(r.session.date), sessionId: r.sessionId, sets: [{ reps: r.reps, weightGrams: r.weightGrams, durationSec: r.durationSec }] });
    else if (g.sessionId === r.sessionId) g.sets.unshift({ reps: r.reps, weightGrams: r.weightGrams, durationSec: r.durationSec });
  }
  return out;
}

export async function getSessionSummary(userId: string, id: string, locale: AppLocale): Promise<SessionSummary | null> {
  const s = await db.fitnessSession.findFirst({
    where: { id, userId },
    include: {
      workout: { select: { name: true } },
      sets: { orderBy: { completedAt: 'asc' }, include: { exercise: { select: EXERCISE_VIEW } } },
    },
  });
  if (!s) return null;
  const end = s.endedAt ?? s.sets[s.sets.length - 1]?.completedAt ?? s.startedAt;
  const rests = s.sets.slice(0, -1).map((x) => x.restSec).filter((r): r is number => r !== null);
  const groups = new Map<string, { exercise: ExerciseView; sets: SessionSetView[] }>();
  for (const x of s.sets) {
    const g = groups.get(x.exerciseId) ?? { exercise: toExerciseView(x.exercise, locale), sets: [] };
    g.sets.push(setView(x));
    groups.set(x.exerciseId, g);
  }
  const [prevSession, prevByEx] = await Promise.all([
    previousSessionOf(userId, s),
    previousByExercise(userId, [...groups.keys()], s.startedAt),
  ]);
  return {
    id: s.id,
    name: s.workout?.name ?? null,
    date: fromDbDate(s.date),
    startedAt: s.startedAt.toISOString(),
    durationSec: Math.max(0, Math.round((end.getTime() - s.startedAt.getTime()) / 1000)),
    exercises: groups.size,
    sets: s.sets.length,
    reps: s.sets.reduce((n, x) => n + (x.reps ?? 0), 0),
    volumeGrams: s.sets.reduce((n, x) => n + (x.reps ?? 0) * (x.weightGrams ?? 0), 0),
    avgRestSec: rests.length ? Math.round(rests.reduce((a, b) => a + b, 0) / rests.length) : null,
    totals: sessionTotals(s.sets.map(nn)),
    previous: prevSession,
    byExercise: [...groups.entries()].map(([exId, g]) => {
      const prev = prevByEx.get(exId);
      return { ...g, previous: prev ? { date: prev.date, sets: prev.sets } : null };
    }),
  };
}

// ─── Exercício: detalhe e histórico ───────────────────────────────────────────────────────────────

export async function getExerciseDetail(userId: string, id: string, locale: AppLocale) {
  const e = await db.exercise.findFirst({ where: { id, OR: [{ source: 'LIBRARY' }, { ownerId: userId }] } });
  if (!e) return null;
  return {
    view: toExerciseView(e, locale),
    level: e.level,
    images: e.images,
    instructions: exerciseInstructions(e.instructions as Record<string, string[]> | null, locale),
    archived: e.archivedAt !== null,
    defaultRestSec: e.defaultRestSec,
  };
}

/**
 * Histórico do exercício agrupado por sessão (mais recente primeiro). "Descanso antes" = tempo desde a série
 * anterior da mesma sessão (de qualquer exercício).
 */
export async function getExerciseHistory(userId: string, exerciseId: string, take = 40): Promise<ExerciseHistoryGroup[]> {
  const sessions = await db.fitnessSession.findMany({
    where: { userId, sets: { some: { exerciseId } } },
    orderBy: { startedAt: 'desc' },
    take,
    select: { id: true, date: true, sets: { orderBy: { completedAt: 'asc' }, select: { id: true, exerciseId: true, order: true, reps: true, weightGrams: true, durationSec: true, completedAt: true, prKinds: true } } },
  });
  return sessions.map((s) => ({
    date: fromDbDate(s.date),
    sessionId: s.id,
    sets: s.sets.flatMap((x, i) =>
      x.exerciseId === exerciseId
        ? [{
            id: x.id,
            order: x.order,
            time: x.completedAt.toISOString(),
            restBeforeSec: i > 0 ? Math.round((x.completedAt.getTime() - s.sets[i - 1]!.completedAt.getTime()) / 1000) : null,
            reps: x.reps,
            weightGrams: x.weightGrams,
            durationSec: x.durationSec,
            prKinds: x.prKinds,
          }]
        : [],
    ),
  }));
}

/** Notas pessoais de um exercício (ou null). */
export async function getExerciseNote(userId: string, exerciseId: string): Promise<{ text: string; byAi: boolean } | null> {
  return db.exerciseNote.findUnique({ where: { userId_exerciseId: { userId, exerciseId } }, select: { text: true, byAi: true } });
}

/** Perfil de treino (ou null, antes das boas-vindas novas). */
export async function getTrainingProfile(userId: string) {
  return db.trainingProfile.findUnique({ where: { userId } });
}

/**
 * R72 — «Feitos há pouco»: o melhor de cada exercício nas últimas 20 sessões terminadas, do mais recente para o mais
 * antigo, numa só consulta. Quem chama tira os repetidos e os que já não existem (`pickRecent`).
 */
export async function recentExerciseRows(userId: string): Promise<{ exerciseId: string; date: DateISO; weightGrams: number | null; reps: number | null; durationSec: number | null }[]> {
  const rows = await db.$queryRaw<{ exerciseId: string; date: Date; w: number | null; r: number | null; d: number | null }[]>`
    SELECT ss."exerciseId", f.date, max(ss."weightGrams") AS w, max(ss.reps) AS r, max(ss."durationSec") AS d, max(f."startedAt") AS at
    FROM "SessionSet" ss
    JOIN (
      SELECT id, date, "startedAt" FROM "FitnessSession"
      WHERE "userId" = ${userId} AND "endedAt" IS NOT NULL
      ORDER BY "startedAt" DESC LIMIT 20
    ) f ON f.id = ss."sessionId"
    GROUP BY ss."exerciseId", f.id, f.date
    ORDER BY at DESC
    LIMIT 60`;
  return rows.map((r) => ({ exerciseId: r.exerciseId, date: fromDbDate(r.date), weightGrams: r.w, reps: r.r, durationSec: r.d }));
}
