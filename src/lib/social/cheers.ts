import 'server-only';
import { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { toDbDate, todayInTz } from '@/lib/dates';
import { cheerXp, XP } from '@/lib/gamification/xp';
import { pushToUser } from '@/lib/notifications/send';
import { cheerNotification } from '@/lib/notifications/content';
import { blockedIds, friendIds } from './server';

/**
 * Parabéns por um treino. Quem recebe o aviso «Fulana treinou» toca nele e dá os parabéns: confetes de um lado, +5 XP
 * (até 10 parabéns por treino) e um aviso do outro. Um por amigo e por treino; só entre amigos, sem bloqueios, e só
 * para treinos dos últimos 7 dias. O XP é calculado a partir destas linhas (como o resto do XP).
 */
const MAX_AGE_DAYS = 7;

export interface CheerTarget {
  sessionId: string;
  friend: { id: string; name: string; handle: string; avatarUrl: string | null };
  /** Já tinha dado os parabéns a este treino. */
  already: boolean;
  /** Quem dá os parabéns já treinou hoje (sem «Bora treinar»). */
  trainedToday: boolean;
  xp: number;
}

/** O treino a que `viewerId` pode dar os parabéns, ou null (não é amigo, bloqueado, o próprio, antigo ou sem séries). */
export async function cheerTarget(viewerId: string, sessionId: string): Promise<CheerTarget | null> {
  const s = await db.fitnessSession.findFirst({
    where: { id: sessionId, endedAt: { not: null }, sets: { some: {} } },
    select: { userId: true, endedAt: true, user: { select: { isBot: true, socialProfile: { select: { handle: true, displayName: true, avatarUrl: true } } } } },
  });
  const prof = s?.user.socialProfile;
  if (!s || !prof || s.userId === viewerId) return null;
  if (Date.now() - s.endedAt!.getTime() > MAX_AGE_DAYS * 86_400_000) return null;
  const [friends, blocked, mine, viewer] = await Promise.all([
    friendIds(viewerId),
    blockedIds(viewerId),
    db.cheer.findUnique({ where: { fromUserId_sessionId: { fromUserId: viewerId, sessionId } }, select: { id: true } }),
    db.user.findUnique({ where: { id: viewerId }, select: { timezone: true } }),
  ]);
  if (!friends.has(s.userId) || blocked.has(s.userId)) return null;
  const today = todayInTz(viewer?.timezone ?? 'Europe/Lisbon');
  const where = { userId: viewerId, date: toDbDate(today) };
  const [session, activity] = await Promise.all([
    db.fitnessSession.findFirst({ where: { ...where, endedAt: { not: null }, sets: { some: {} } }, select: { id: true } }),
    db.activity.findFirst({ where: { ...where, durationSec: { gte: 60 } }, select: { id: true } }),
  ]);
  return {
    sessionId,
    friend: { id: s.userId, name: prof.displayName, handle: prof.handle, avatarUrl: prof.avatarUrl },
    already: !!mine,
    trainedToday: !!(session || activity),
    xp: XP.cheer,
  };
}

/** Dá os parabéns (idempotente). Devolve se foi agora (e avisa quem treinou) ou se já tinha sido. */
export async function giveCheer(viewerId: string, sessionId: string): Promise<'sent' | 'already' | null> {
  const target = await cheerTarget(viewerId, sessionId);
  if (!target) return null;
  if (target.already) return 'already';
  try {
    await db.cheer.create({ data: { fromUserId: viewerId, toUserId: target.friend.id, sessionId } });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') return 'already';
    throw err;
  }
  const [from, to] = await Promise.all([
    db.socialProfile.findUnique({ where: { userId: viewerId }, select: { displayName: true } }),
    db.user.findUnique({ where: { id: target.friend.id }, select: { locale: true, isBot: true } }),
  ]);
  if (from && to && !to.isBot) {
    // Uma etiqueta por treino: vários parabéns ao mesmo treino substituem-se no ecrã de bloqueio.
    await pushToUser(target.friend.id, { ...cheerNotification(to.locale, from.displayName, XP.cheer), tag: `cheer-${sessionId}` }).catch(() => 0);
  }
  return 'sent';
}

/** Parabéns recebidos e ainda não celebrados (últimos 14 dias): para o pop-up com confetes. */
export async function newCheers(userId: string): Promise<{ key: string; names: string[]; count: number; xp: number } | null> {
  const rows = await db.cheer.findMany({
    where: { toUserId: userId, seenAt: null, createdAt: { gte: new Date(Date.now() - 14 * 86_400_000) } },
    orderBy: { createdAt: 'desc' },
    select: { id: true, sessionId: true, from: { select: { socialProfile: { select: { displayName: true } } } } },
  });
  if (!rows.length) return null;
  const perSession = new Map<string, number>();
  for (const r of rows) perSession.set(r.sessionId, (perSession.get(r.sessionId) ?? 0) + 1);
  const names = [...new Set(rows.map((r) => r.from.socialProfile?.displayName).filter((n): n is string => !!n))];
  // O XP mostrado é o que estes parabéns dão (respeita o máximo por treino, sem contar os já vistos).
  const xp = [...perSession.values()].reduce((n, c) => n + cheerXp(c), 0);
  return { key: rows.map((r) => r.id).join(), names, count: rows.length, xp };
}
