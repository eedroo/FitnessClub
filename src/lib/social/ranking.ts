import 'server-only';
import { notSuspendedWhere, isSuspended } from '@/lib/moderation/rules';
import { unstable_cache } from 'next/cache';
import { db } from '@/lib/db';
import { addDays, toDbDate, todayInTz, type DateISO } from '@/lib/dates';
import { lastFinishedWeekStart, shiftWeek, weekStartOf } from '@/lib/weeks';
import { levelsFor, weekStats } from '@/lib/gamification/server';
import { blockedIds } from './server';
import { leagueOf, podium, rankLeague, type League } from './leagues';
import { pushToUser } from '@/lib/notifications/send';
import { hiddenBotIds } from '@/lib/bots/server';
import { leaguePodiumNotification, leagueStartNotification, leagueWinNotification, rankingLaunchNotification } from '@/lib/notifications/content';

/**
 * Ranking semanal por ligas. A semana é domingo a sábado nas datas de cada pessoa (as sessões e atividades já são
 * gravadas com a data local). Entra quem está no ranking (`SocialProfile.inRanking`) e treinou nessa semana.
 */

/** Quem está no ranking e treinou (sessão com séries ou atividade) na semana de `weekStart`. */
async function activeIn(weekStart: DateISO): Promise<string[]> {
  const range = { gte: toDbDate(weekStart), lte: toDbDate(addDays(weekStart, 6)) };
  const [sessions, activities] = await Promise.all([
    db.fitnessSession.findMany({ where: { endedAt: { not: null }, date: range, sets: { some: {} } }, select: { userId: true }, distinct: ['userId'] }),
    db.activity.findMany({ where: { date: range, durationSec: { gte: 60 } }, select: { userId: true }, distinct: ['userId'] }),
  ]);
  const ids = [...new Set([...sessions, ...activities].map((x) => x.userId))];
  if (!ids.length) return [];
  // R85: quem está suspenso da comunidade sai do ranking.
  const inRanking = await db.socialProfile.findMany({ where: { userId: { in: ids }, inRanking: true, user: notSuspendedWhere() }, select: { userId: true } });
  return inRanking.map((p) => p.userId);
}

export interface BoardRow {
  userId: string;
  handle: string;
  name: string;
  avatarUrl: string | null;
  level: number;
  xp: number;
  rank: number;
  me: boolean;
  isBot: boolean;
}

/** Todos os participantes da semana, com nível, liga, XP e posição dentro da liga. */
async function computeStandings(weekStart: DateISO, extra: string[] = []) {
  const ids = [...new Set([...(await activeIn(weekStart)), ...extra])];
  if (!ids.length) return [] as (Omit<BoardRow, 'me'> & { league: League })[];
  const [levels, stats, profiles] = await Promise.all([
    levelsFor(ids),
    weekStats(ids, weekStart),
    db.socialProfile.findMany({ where: { userId: { in: ids } }, select: { userId: true, handle: true, displayName: true, avatarUrl: true, user: { select: { isBot: true } } } }),
  ]);
  const xp = new Map(stats.map((s) => [s.userId, s.xp]));
  const rows = profiles.map((p) => {
    const level = levels.get(p.userId) ?? 1;
    return { userId: p.userId, handle: p.handle, name: p.displayName, avatarUrl: p.avatarUrl, isBot: p.user.isBot, level, league: leagueOf(level), xp: xp.get(p.userId) ?? 0 };
  });
  const out: (Omit<BoardRow, 'me'> & { league: League })[] = [];
  for (const league of new Set(rows.map((r) => r.league))) out.push(...rankLeague(rows.filter((r) => r.league === league)));
  return out;
}

/**
 * As posições da semana, em cache 5 minutos (o cartão do ranking aparece em cada visita ao Feed e calcula o nível de
 * toda a gente). Com pessoas extra (quem vê, mesmo sem ter treinado), calcula na hora.
 */
async function standings(weekStart: DateISO, extra: string[] = []) {
  const cached = await unstable_cache(() => computeStandings(weekStart), ['league-standings-v1', weekStart], { revalidate: 300 })();
  const missing = extra.filter((id) => !cached.some((r) => r.userId === id));
  if (!missing.length) return cached;
  // Quem ainda não treinou esta semana: só a linha dela (0 XP, no fim da liga), sem recalcular toda a gente.
  const [levels, profiles] = await Promise.all([
    levelsFor(missing),
    db.socialProfile.findMany({ where: { userId: { in: missing } }, select: { userId: true, handle: true, displayName: true, avatarUrl: true, user: { select: { isBot: true } } } }),
  ]);
  const extraRows = profiles.map((p) => {
    const level = levels.get(p.userId) ?? 1;
    const league = leagueOf(level);
    const rank = cached.filter((r) => r.league === league && r.xp > 0).length + 1;
    return { userId: p.userId, handle: p.handle, name: p.displayName, avatarUrl: p.avatarUrl, isBot: p.user.isBot, level, league, xp: 0, rank };
  });
  return [...cached, ...extraRows];
}

export interface LeagueBoard {
  weekStart: DateISO;
  /** A liga a mostrar (a da pessoa por defeito). */
  league: League;
  myLeague: League;
  /** Fora do ranking (desligou): vê na mesma, sem aparecer. */
  inRanking: boolean;
  rows: BoardRow[];
  /** Pessoas por liga nesta semana (para os separadores). */
  counts: Record<League, number>;
}

/** O ranking desta semana para quem vê: a sua liga (ou `league`), sem quem bloqueou ou foi bloqueado. */
export async function getLeagueBoard(viewerId: string, league?: League): Promise<LeagueBoard> {
  const [user, profile, blocked] = await Promise.all([
    db.user.findUnique({ where: { id: viewerId }, select: { timezone: true, communitySuspendedAt: true, communitySuspendedUntil: true } }),
    db.socialProfile.findUnique({ where: { userId: viewerId }, select: { inRanking: true } }),
    blockedIds(viewerId),
  ]);
  const weekStart = weekStartOf(todayInTz(user?.timezone ?? 'Europe/Lisbon'));
  // R85: suspensa da comunidade = fora do ranking (como quem saiu), até ao fim da suspensão.
  const inRanking = (profile?.inRanking ?? true) && !(user && isSuspended(user, new Date()));
  const all = await standings(weekStart, inRanking ? [viewerId] : []);
  const myLevel = all.find((r) => r.userId === viewerId)?.level ?? (await levelsFor([viewerId])).get(viewerId) ?? 1;
  const myLeague = leagueOf(myLevel);
  const shown = league ?? myLeague;
  const counts = { bronze: 0, silver: 0, gold: 0, platinum: 0, diamond: 0 } as Record<League, number>;
  for (const r of all) counts[r.league]++;
  const rows = all
    .filter((r) => r.league === shown && !blocked.has(r.userId))
    .map(({ league: _l, ...r }) => ({ ...r, me: r.userId === viewerId }));
  return { weekStart, league: shown, myLeague, inRanking, rows, counts };
}

/**
 * Fecha a semana de `weekStart`: grava o pódio de cada liga (`LeagueResult`, idempotente) e devolve-o para os
 * avisos. Corre ao domingo, depois de a semana ter acabado para toda a gente.
 */
export async function closeLeagueWeek(weekStart: DateISO): Promise<{ userId: string; league: League; rank: number; xp: number }[]> {
  // Os bots (contas de demonstração) competem a sério e podem ficar no pódio; ocultos, não entram.
  const hidden = new Set(await hiddenBotIds());
  // Sem a cache: o fecho conta com os números finais.
  const all = (await computeStandings(weekStart)).filter((r) => !hidden.has(r.userId));
  const winners = [...new Set(all.map((r) => r.league))].flatMap((league) => podium(rankLeague(all.filter((r) => r.league === league))));
  const out = winners.map((w) => ({ userId: w.userId, league: w.league, rank: w.rank, xp: w.xp }));
  for (const w of out) {
    await db.leagueResult.upsert({
      where: { userId_weekStart: { userId: w.userId, weekStart: toDbDate(weekStart) } },
      create: { userId: w.userId, weekStart: toDbDate(weekStart), league: w.league, rank: w.rank, xp: w.xp },
      update: { league: w.league, rank: w.rank, xp: w.xp },
    });
  }
  return out;
}

/**
 * Avisos de domingo: quem ficou no pódio recebe a vitória; os outros que estão no ranking recebem o pódio da sua liga
 * (quem ganhou) e que começou uma nova semana. Quem saiu do ranking não recebe nada.
 */
export async function notifyLeagueWeek(winners: { userId: string; league: string; rank: number }[]): Promise<{ sent: number }> {
  const subs = await db.pushSubscription.findMany({ select: { userId: true }, distinct: ['userId'] });
  const ids = subs.map((s) => s.userId);
  if (!ids.length) return { sent: 0 };
  const people = await db.user.findMany({ where: { id: { in: ids }, isBot: false, socialProfile: { inRanking: true } }, select: { id: true, locale: true } });
  // O pódio de cada liga, pela ordem, com os nomes (para quem não ganhou saber quem ganhou na sua liga).
  const names = new Map(
    (await db.socialProfile.findMany({ where: { userId: { in: winners.map((w) => w.userId) } }, select: { userId: true, displayName: true } })).map((p) => [p.userId, p.displayName]),
  );
  const podiums = new Map<string, string[]>();
  for (const w of [...winners].sort((a, b) => a.rank - b.rank)) podiums.set(w.league, [...(podiums.get(w.league) ?? []), names.get(w.userId) ?? '—']);
  const levels = await levelsFor(people.map((p) => p.id));
  const won = new Map(winners.map((w) => [w.userId, w]));
  let sent = 0;
  for (const p of people) {
    const w = won.get(p.id);
    const podium = podiums.get(leagueOf(levels.get(p.id) ?? 1));
    const content = w
      ? leagueWinNotification(p.locale, w.league, w.rank)
      : podium?.length
        ? leaguePodiumNotification(p.locale, leagueOf(levels.get(p.id) ?? 1), podium)
        : leagueStartNotification(p.locale);
    sent += await pushToUser(p.id, { ...content, tag: w ? 'league-win' : 'league-week' }).catch(() => 0);
  }
  return { sent };
}

/**
 * Recupera semanas que não foram fechadas (até dezembro de 2026 o job fechava a semana seguinte, vazia, e ninguém
 * ganhava). Fecha as últimas `weeks` semanas terminadas (idempotente). Só as vitórias da semana mais recente ficam com
 * pop-up e recebem o aviso; as mais antigas entram nas Conquistas já vistas, para não haver vários pop-ups seguidos.
 */
export async function catchUpLeagueWeeks(weeks = 4): Promise<{ weeks: DateISO[]; results: number; sent: number }> {
  const latest = lastFinishedWeekStart(todayInTz('UTC'));
  const starts = Array.from({ length: weeks }, (_, i) => shiftWeek(latest, i));
  let results = 0;
  let latestWinners: Awaited<ReturnType<typeof closeLeagueWeek>> = [];
  for (const weekStart of starts) {
    const existing = await db.leagueResult.count({ where: { weekStart: toDbDate(weekStart) } });
    const winners = await closeLeagueWeek(weekStart);
    results += winners.length;
    if (weekStart === latest) latestWinners = existing ? [] : winners;
    else if (!existing && winners.length) {
      await db.leagueResult.updateMany({ where: { weekStart: toDbDate(weekStart), seenAt: null }, data: { seenAt: new Date() } });
    }
  }
  let sent = 0;
  for (const w of latestWinners) {
    const u = await db.user.findUnique({ where: { id: w.userId }, select: { locale: true, isBot: true } });
    if (!u || u.isBot) continue;
    sent += await pushToUser(w.userId, { ...leagueWinNotification(u.locale, w.league, w.rank), tag: 'league-win' }).catch(() => 0);
  }
  return { weeks: starts, results, sent };
}

/** Anúncio único do ranking (botão no admin): a todos com notificações que estão no ranking. */
export async function announceRanking(): Promise<{ people: number; sent: number }> {
  const subs = await db.pushSubscription.findMany({ select: { userId: true }, distinct: ['userId'] });
  const people = await db.user.findMany({ where: { id: { in: subs.map((s) => s.userId) }, socialProfile: { inRanking: true } }, select: { id: true, locale: true } });
  let sent = 0;
  for (const p of people) sent += await pushToUser(p.id, { ...rankingLaunchNotification(p.locale), tag: 'ranking-launch' }).catch(() => 0);
  return { people: people.length, sent };
}
