import 'server-only';
import { weeklyFrequency } from '@/lib/fitness/profile';
import { db } from '@/lib/db';
import { addDays, fromDbDate, toDbDate, todayInTz } from '@/lib/dates';
import { shiftWeek, sundaysBetween, weekStartOf } from '@/lib/weeks';
import { badgeStates, type BadgeId, type BadgeState } from './badges';
import { cheerXp, counts, sessionXp, weekGoal, XP, xpSummary, type XpSession, type XpSummary } from './xp';
import type { WeekStat } from '@/lib/social/groups';
import { STRENGTH_STANDARDS, mergeBest, strengthLevel, type StrengthBest, type StrengthLevel } from './strength';
import { gameFresh } from './stored';
import type { Prisma, UserGame as GameRow } from '@prisma/client';

/** Parabéns recebidos por treino (id da sessão → quantos). */
async function cheersBySession(where: { toUserId: string | { in: string[] } } | { sessionId: { in: string[] } }): Promise<Map<string, number>> {
  const rows = await db.cheer.groupBy({ by: ['sessionId'], where, _count: { _all: true } });
  return new Map(rows.map((r) => [r.sessionId, r._count._all]));
}

/** Sessões terminadas da pessoa, em ordem, com nº de séries e de recordes (base de todo o XP e emblemas). */
async function xpSessions(userId: string): Promise<XpSession[]> {
  const [sessions, prs, activities] = await Promise.all([
    db.fitnessSession.findMany({
      where: { userId, endedAt: { not: null } },
      orderBy: { startedAt: 'asc' },
      select: { id: true, date: true, startedAt: true, _count: { select: { sets: true } } },
    }),
    db.sessionSet.groupBy({ by: ['sessionId'], where: { userId, NOT: { prKinds: { isEmpty: true } } }, _count: { _all: true } }),
    db.activity.findMany({ where: { userId }, select: { id: true, date: true, startedAt: true, durationSec: true } }),
  ]);
  const prBy = new Map(prs.map((p) => [p.sessionId, p._count._all]));
  const cheerBy = await cheersBySession({ toUserId: userId });
  // Sessões e atividades por ordem cronológica (as atividades contam para a semana e dão XP pelos minutos).
  return [
    ...sessions.map((s) => ({ at: s.startedAt.getTime(), id: s.id, date: fromDbDate(s.date), sets: s._count.sets, prs: prBy.get(s.id) ?? 0, cheers: cheerBy.get(s.id) })),
    ...activities.map((a) => ({ at: a.startedAt.getTime(), id: a.id, date: fromDbDate(a.date), sets: 0, prs: 0, activityMinutes: Math.floor(a.durationSec / 60) })),
  ]
    .sort((a, b) => a.at - b.at)
    .map(({ at: _at, ...x }) => ({ ...x, weekStart: weekStartOf(x.date) }));
}

const consecutive = (a: string, b: string) => shiftWeek(b, 1) === a;
const weekEnd = (start: string) => addDays(start, 6);

function compute(sessions: XpSession[], today: string, plannedDays: number | null) {
  const first = sessions.find(counts);
  const weeks = first ? sundaysBetween(first.weekStart, weekStartOf(today)) : [];
  const summary = xpSummary(sessions, weeks, plannedDays);
  const badges = badgeStates(sessions, summary.weeks.weeks, weekEnd, consecutive);
  return { summary, badges };
}

export interface Gamification {
  summary: XpSummary;
  badges: BadgeState[];
}

/** Calcula do zero a partir das sessões (pesado: lê o histórico todo). Só o guardado em `UserGame` o chama. */
async function computeGamification(userId: string): Promise<Gamification & { today: string }> {
  const [user, profile, sessions] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
    db.trainingProfile.findUnique({ where: { userId }, select: { trainingDays: true, daysPerWeek: true } }),
    xpSessions(userId),
  ]);
  const today = todayInTz(user?.timezone ?? 'Europe/Lisbon');
  return { ...compute(sessions, today, (profile && weeklyFrequency(profile)) || null), today };
}

/**
 * Algo que conta para o XP mudou (treino terminado, séries editadas, recordes, atividade, parabéns recebido, dias
 * planeados): o guardado fica por recalcular na próxima leitura. Barato (um UPDATE); chamar em cada escrita dessas.
 */
export async function markGameDirty(userIds: string | string[]): Promise<void> {
  const ids = Array.isArray(userIds) ? userIds : [userIds];
  if (ids.length) await db.userGame.updateMany({ where: { userId: { in: ids } }, data: { dirty: true } });
}

/** Recalcula e guarda (ou devolve o guardado, se ainda vale). */
async function storedGame(userId: string, row?: GameRow | null, tz?: string): Promise<Gamification> {
  const current = row === undefined ? await db.userGame.findUnique({ where: { userId } }) : row;
  if (current) {
    const zone = tz ?? (await db.user.findUnique({ where: { id: userId }, select: { timezone: true } }))?.timezone ?? 'Europe/Lisbon';
    if (gameFresh(current, weekStartOf(todayInTz(zone)), new Date())) {
      return { summary: current.summary as unknown as XpSummary, badges: current.badges as unknown as BadgeState[] };
    }
  }
  const g = await computeGamification(userId);
  const data = {
    level: g.summary.level,
    xp: g.summary.xp,
    summary: g.summary as unknown as Prisma.InputJsonValue,
    badges: g.badges as unknown as Prisma.InputJsonValue,
    weekStart: toDbDate(weekStartOf(g.today)),
    dirty: false,
    computedAt: new Date(),
  };
  await db.userGame.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  return { summary: g.summary, badges: g.badges };
}

export async function getGamification(userId: string): Promise<Gamification> {
  return storedGame(userId);
}

/** O que uma sessão rendeu: o XP dela e os emblemas ganhos com ela (para o resumo da sessão). */
export async function sessionRewards(userId: string, sessionId: string): Promise<{ xp: number; badges: BadgeId[]; level: number; levelUp: boolean } | null> {
  const [profile, sessions] = await Promise.all([
    db.trainingProfile.findUnique({ where: { userId }, select: { trainingDays: true, daysPerWeek: true } }),
    xpSessions(userId),
  ]);
  const i = sessions.findIndex((s) => s.id === sessionId);
  if (i < 0) return null;
  const s = sessions[i]!;
  const planned = (profile && weeklyFrequency(profile)) || null;
  // Até ao fim da semana desta sessão, com e sem ela.
  const until = sessions.slice(0, i + 1);
  const before = sessions.slice(0, i);
  const day = s.date;
  const withIt = compute(until, day, planned);
  const without = compute(before, day, planned);
  const had = new Set(without.badges.filter((b) => b.earnedOn).map((b) => b.id));
  return {
    xp: withIt.summary.xp - without.summary.xp || sessionXp(s),
    badges: withIt.badges.filter((b) => b.earnedOn && !had.has(b.id)).map((b) => b.id),
    level: withIt.summary.level,
    levelUp: withIt.summary.level > without.summary.level,
  };
}

/** Melhores marcas nos exercícios com padrão e o peso do corpo mais recente (só com o consentimento de saúde). */
export async function getStrengthBests(userId: string, only?: string[]): Promise<{ bodyGrams: number | null; best: Record<string, StrengthBest> }> {
  const ids = Object.keys(STRENGTH_STANDARDS).filter((id) => !only || only.includes(id));
  if (!ids.length) return { bodyGrams: null, best: {} };
  const [user, weight, sets] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { wellbeingConsentAt: true } }),
    db.bodyWeightEntry.findFirst({ where: { userId }, orderBy: { date: 'desc' }, select: { grams: true } }),
    db.sessionSet.findMany({ where: { userId, exerciseId: { in: ids } }, select: { exerciseId: true, reps: true, weightGrams: true, durationSec: true } }),
  ]);
  const best: Record<string, StrengthBest> = {};
  for (const s of sets) best[s.exerciseId] = mergeBest(best[s.exerciseId], s);
  return { bodyGrams: user?.wellbeingConsentAt ? (weight?.grams ?? null) : null, best };
}

/** Níveis de força (só a pessoa vê). `needsWeight`: há exercícios com carga à espera do peso do corpo. */
export async function getStrengthLevels(userId: string): Promise<{ levels: StrengthLevel[]; needsWeight: boolean; bodyGrams: number | null; best: Record<string, StrengthBest> }> {
  const { bodyGrams, best } = await getStrengthBests(userId);
  const levels: StrengthLevel[] = [];
  let needsWeight = false;
  for (const [id, b] of Object.entries(best)) {
    const lvl = strengthLevel(id, b, bodyGrams);
    if (lvl) levels.push(lvl);
    else if (STRENGTH_STANDARDS[id]?.by === 'ratio' && b.e1rmGrams && !bodyGrams) needsWeight = true;
  }
  // R79: o peso e as melhores marcas também, para a linha de cada exercício nas Conquistas.
  return { levels, needsWeight, bodyGrams, best };
}

/** Números de uma semana (domingo `weekStart`) para várias pessoas: treinos, minutos e XP (para os grupos). */
export async function weekStats(userIds: string[], weekStart: string): Promise<WeekStat[]> {
  if (!userIds.length) return [];
  const range = { gte: toDbDate(weekStart), lte: toDbDate(addDays(weekStart, 6)) };
  const [sessions, activities, profiles] = await Promise.all([
    db.fitnessSession.findMany({
      where: { userId: { in: userIds }, endedAt: { not: null }, date: range },
      select: { id: true, userId: true, startedAt: true, endedAt: true, _count: { select: { sets: true } } },
    }),
    db.activity.findMany({ where: { userId: { in: userIds }, date: range }, select: { userId: true, durationSec: true } }),
    db.trainingProfile.findMany({ where: { userId: { in: userIds } }, select: { userId: true, trainingDays: true, daysPerWeek: true } }),
  ]);
  const prs = sessions.length
    ? await db.sessionSet.groupBy({ by: ['sessionId'], where: { sessionId: { in: sessions.map((s) => s.id) }, NOT: { prKinds: { isEmpty: true } } }, _count: { _all: true } })
    : [];
  const prBy = new Map(prs.map((p) => [p.sessionId, p._count._all]));
  const cheerBy = sessions.length ? await cheersBySession({ sessionId: { in: sessions.map((s) => s.id) } }) : new Map<string, number>();
  const planned = new Map(profiles.map((p) => [p.userId, weeklyFrequency(p) || null]));
  return userIds.map((userId) => {
    const mine = sessions.filter((s) => s.userId === userId && s._count.sets > 0);
    const acts = activities.filter((a) => a.userId === userId);
    const count = mine.length + acts.filter((a) => a.durationSec >= 60).length;
    const minutes =
      mine.reduce((n, s) => n + Math.round((s.endedAt!.getTime() - s.startedAt.getTime()) / 60000), 0) + acts.reduce((n, a) => n + Math.floor(a.durationSec / 60), 0);
    const xp =
      mine.reduce((n, s) => n + sessionXp({ sets: s._count.sets, prs: prBy.get(s.id) ?? 0 }) + cheerXp(cheerBy.get(s.id)), 0) +
      acts.reduce((n, a) => n + sessionXp({ sets: 0, prs: 0, activityMinutes: Math.floor(a.durationSec / 60) }), 0) +
      (count >= weekGoal(planned.get(userId) ?? null) ? XP.week : 0);
    return { userId, sessions: count, minutes, xp };
  });
}

/**
 * Nível (XP de sempre) de várias pessoas de uma vez, com as mesmas regras de `getGamification` (para o ranking por
 * ligas): poucas consultas para todas, em vez de uma série por pessoa.
 */
/** Nível de várias pessoas (feed, ranking): o guardado; só quem está por recalcular é calculado (e guardado). */
export async function levelsFor(userIds: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const ids = [...new Set(userIds)];
  if (!ids.length) return out;
  const [rows, users] = await Promise.all([
    db.userGame.findMany({ where: { userId: { in: ids } } }),
    db.user.findMany({ where: { id: { in: ids } }, select: { id: true, timezone: true } }),
  ]);
  const byId = new Map(rows.map((r) => [r.userId, r]));
  const now = new Date();
  const stale: { id: string; tz: string }[] = [];
  for (const u of users) {
    const r = byId.get(u.id);
    if (r && gameFresh(r, weekStartOf(todayInTz(u.timezone)), now)) out.set(u.id, r.level);
    else stale.push({ id: u.id, tz: u.timezone });
  }
  // Poucos de cada vez: no arranque (sem nada guardado) não abrir dezenas de leituras pesadas em paralelo.
  for (let i = 0; i < stale.length; i += 4) {
    const batch = stale.slice(i, i + 4);
    const games = await Promise.all(batch.map((u) => storedGame(u.id, null, u.tz)));
    batch.forEach((u, k) => out.set(u.id, games[k]!.summary.level));
  }
  return out;
}

/** Cálculo antigo, em lote, só do nível (sem guardar). Mantido para comparação nos testes manuais. */
export async function computeLevels(userIds: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (!userIds.length) return out;
  const [users, profiles, sessions, prs, activities] = await Promise.all([
    db.user.findMany({ where: { id: { in: userIds } }, select: { id: true, timezone: true } }),
    db.trainingProfile.findMany({ where: { userId: { in: userIds } }, select: { userId: true, trainingDays: true, daysPerWeek: true } }),
    db.fitnessSession.findMany({
      where: { userId: { in: userIds }, endedAt: { not: null } },
      select: { id: true, userId: true, date: true, startedAt: true, _count: { select: { sets: true } } },
    }),
    db.sessionSet.groupBy({ by: ['sessionId'], where: { userId: { in: userIds }, NOT: { prKinds: { isEmpty: true } } }, _count: { _all: true } }),
    db.activity.findMany({ where: { userId: { in: userIds } }, select: { id: true, userId: true, date: true, startedAt: true, durationSec: true } }),
  ]);
  const prBy = new Map(prs.map((p) => [p.sessionId, p._count._all]));
  const cheerBy = await cheersBySession({ toUserId: { in: userIds } });
  const planned = new Map(profiles.map((p) => [p.userId, weeklyFrequency(p) || null]));
  const byUser = new Map<string, { at: number; s: Omit<XpSession, 'weekStart'> }[]>();
  const push = (uid: string, at: number, s: Omit<XpSession, 'weekStart'>) => byUser.set(uid, [...(byUser.get(uid) ?? []), { at, s }]);
  for (const s of sessions) push(s.userId, s.startedAt.getTime(), { id: s.id, date: fromDbDate(s.date), sets: s._count.sets, prs: prBy.get(s.id) ?? 0, cheers: cheerBy.get(s.id) });
  for (const a of activities)
    push(a.userId, a.startedAt.getTime(), { id: a.id, date: fromDbDate(a.date), sets: 0, prs: 0, activityMinutes: Math.floor(a.durationSec / 60) });
  for (const u of users) {
    const list = (byUser.get(u.id) ?? []).sort((a, b) => a.at - b.at).map(({ s }) => ({ ...s, weekStart: weekStartOf(s.date) }));
    out.set(u.id, compute(list, todayInTz(u.timezone), planned.get(u.id) ?? null).summary.level);
  }
  return out;
}
