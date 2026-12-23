import 'server-only';
import { db } from '@/lib/db';
import { pushToUser } from './send';
import { appBackNotification, newLookNotification } from './content';

/** Intervalo mínimo entre dois avisos gerais iguais (evita enviar duas vezes por engano). */
export const BROADCAST_GAP_MS = 12 * 60 * 60 * 1000;

/**
 * Aviso «voltámos» por push a todas as pessoas (sem bots) com notificações ligadas, na língua de cada uma.
 * Guarda a hora do envio em `AppSetting` e recusa repetir dentro de 12 h.
 */
export async function announceAppBack(now = new Date()): Promise<{ ok: true; people: number; sent: number } | { ok: false; error: string }> {
  const key = 'broadcast:app-back';
  const last = await db.appSetting.findUnique({ where: { key } });
  const at = (last?.value as { sentAt?: string } | null)?.sentAt;
  if (at && now.getTime() - new Date(at).getTime() < BROADCAST_GAP_MS) return { ok: false, error: `Já enviado às ${new Date(at).toISOString().slice(11, 16)} UTC. Só se pode repetir 12 h depois.` };
  await db.appSetting.upsert({ where: { key }, create: { key, value: { sentAt: now.toISOString() } }, update: { value: { sentAt: now.toISOString() } } });
  const subs = await db.pushSubscription.findMany({ select: { userId: true }, distinct: ['userId'] });
  const people = await db.user.findMany({ where: { id: { in: subs.map((s) => s.userId) }, isBot: false }, select: { id: true, locale: true } });
  let sent = 0;
  // Dez de cada vez: rápido sem abrir centenas de ligações ao mesmo tempo.
  for (let i = 0; i < people.length; i += 10) {
    const counts = await Promise.all(people.slice(i, i + 10).map((p) => pushToUser(p.id, { ...appBackNotification(p.locale), tag: 'app-back' }).catch(() => 0)));
    sent += counts.reduce((a, b) => a + b, 0);
  }
  return { ok: true, people: people.length, sent };
}

/**
 * Anúncio «ganhámos uma cara nova» (1.2) por push a todas as pessoas (sem bots) com notificações, na língua de cada uma.
 * Só uma vez: a hora do envio fica em `AppSetting` e um segundo envio é recusado. O pop-up no app é à parte
 * (`NewLookDialog`, para todas as contas, com ou sem notificações).
 */
export async function announceNewLook(now = new Date()): Promise<{ ok: true; people: number; sent: number } | { ok: false; error: string }> {
  const key = 'broadcast:new-look';
  const last = await db.appSetting.findUnique({ where: { key } });
  const at = (last?.value as { sentAt?: string } | null)?.sentAt;
  if (at) return { ok: false, error: `Já enviado em ${at.slice(0, 16).replace('T', ' ')} UTC. Este anúncio só se envia uma vez.` };
  await db.appSetting.upsert({ where: { key }, create: { key, value: { sentAt: now.toISOString() } }, update: { value: { sentAt: now.toISOString() } } });
  const subs = await db.pushSubscription.findMany({ select: { userId: true }, distinct: ['userId'] });
  const people = await db.user.findMany({ where: { id: { in: subs.map((s) => s.userId) }, isBot: false }, select: { id: true, locale: true } });
  let sent = 0;
  for (let i = 0; i < people.length; i += 10) {
    const counts = await Promise.all(people.slice(i, i + 10).map((p) => pushToUser(p.id, { ...newLookNotification(p.locale), tag: 'new-look' }).catch(() => 0)));
    sent += counts.reduce((a, b) => a + b, 0);
  }
  return { ok: true, people: people.length, sent };
}
