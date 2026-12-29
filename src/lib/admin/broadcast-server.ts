import 'server-only';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { pushToUser } from '@/lib/notifications/send';
import { peopleWhere } from './home';
import { localeOf, pagePath, type Audience, type BroadcastContent } from './broadcast';

/** R85 — Quem recebe um aviso: contas (sem bots) com notificações ligadas, no público escolhido. */
export function audienceWhere(audience: Audience, now = new Date()): Prisma.UserWhereInput {
  const base: Prisma.UserWhereInput[] = [{ isBot: false }, { pushSubscriptions: { some: {} } }];
  if (audience === 'COACHES') base.push({ coachProfile: { is: { status: 'VERIFIED' } } });
  if (audience === 'ATHLETES') base.push({ OR: [{ coachProfile: { is: null } }, { coachProfile: { is: { status: { not: 'VERIFIED' } } } }] });
  if (audience === 'STOPPED') base.push(peopleWhere('stopped', { text: '', handleOnly: false }, now) as Prisma.UserWhereInput);
  return { AND: base };
}

export function audienceCount(audience: Audience, now = new Date()): Promise<number> {
  return db.user.count({ where: audienceWhere(audience, now) });
}

/**
 * Envia um aviso já reclamado (estado SENDING): dez pessoas de cada vez, na língua de cada uma. Fica SENT com quantas
 * pessoas e quantos dispositivos receberam.
 */
export async function deliverBroadcast(id: string, now = new Date()): Promise<{ people: number; sent: number }> {
  const b = await db.adminBroadcast.findUnique({ where: { id } });
  if (!b || b.status !== 'SENDING') return { people: 0, sent: 0 };
  const content = b.content as unknown as BroadcastContent;
  const url = pagePath(b.page) ?? '/';
  try {
    const people = await db.user.findMany({ where: audienceWhere(b.audience, now), select: { id: true, locale: true } });
    let sent = 0;
    for (let i = 0; i < people.length; i += 10) {
      const counts = await Promise.all(
        people.slice(i, i + 10).map((p) => {
          const c = content[localeOf(p.locale)];
          return pushToUser(p.id, { title: c.title, body: c.body, url, tag: `broadcast-${b.id}` }).catch(() => 0);
        }),
      );
      sent += counts.reduce((a, x) => a + x, 0);
    }
    await db.adminBroadcast.update({ where: { id }, data: { status: 'SENT', people: people.length, sent, sentAt: new Date() } });
    return { people: people.length, sent };
  } catch (err) {
    await db.adminBroadcast.update({ where: { id }, data: { status: 'FAILED' } });
    throw err;
  }
}

/** Avisos marcados cuja hora chegou (corre de 5 em 5 minutos): cada um é reclamado uma só vez. */
export async function runDueBroadcasts(now = new Date()): Promise<number> {
  const due = await db.adminBroadcast.findMany({ where: { status: 'SCHEDULED', scheduledAt: { lte: now } }, select: { id: true } });
  let n = 0;
  for (const d of due) {
    const { count } = await db.adminBroadcast.updateMany({ where: { id: d.id, status: 'SCHEDULED' }, data: { status: 'SENDING' } });
    if (count) {
      await deliverBroadcast(d.id, now);
      n++;
    }
  }
  return n;
}
