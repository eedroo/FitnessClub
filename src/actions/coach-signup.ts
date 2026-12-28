'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { adminEmails } from '@/lib/admin';
import { displayName } from '@/lib/coach/notify';
import { pushToUser } from '@/lib/notifications/send';
import { getEntitlements } from '@/lib/entitlements/server';
import { CURRENT_RELEASE } from '@/lib/release';
import { COACH_TOURS } from '@/lib/coach/tour';
import { COACH_JOIN_COOKIE } from '@/auth.config';
import { acceptSignupInvite } from '@/lib/coach/signup-invite-server';

type Result = { ok: true } | { ok: false; error: string };
const fail = (error = 'common.errors.generic'): Result => ({ ok: false, error });

/**
 * «Aceitar convite» para se tornar coach (R37), para quem abre o link já com sessão. Quem cria conta ou entra a partir
 * do link aceita logo aí (R67, `src/actions/auth.ts`). A seguir: `/coach-setup` (perfil e documento).
 */
export async function acceptCoachSignup(token: string): Promise<Result> {
  const uid = (await auth())?.user?.id;
  if (!uid) return fail('common.errors.unauthorized');
  if (!z.string().min(20).max(80).safeParse(token).success) return fail('coach.join.invite.errors.invalid');
  const done = await acceptSignupInvite(token, uid);
  if (!done) return fail('coach.join.invite.errors.invalid');
  cookies().delete(COACH_JOIN_COOKIE);
  revalidatePath('/', 'layout');
  return { ok: true };
}

/** «Agora não»: esquece o convite à espera (o link continua a funcionar se o abrir outra vez). */
export async function dismissCoachSignup(): Promise<Result> {
  cookies().delete(COACH_JOIN_COOKIE);
  return { ok: true };
}

/**
 * Fim do arranque do coach (R67): fecha as boas-vindas sem as perguntas de quem vem treinar (ficam os valores por
 * omissão, que se mudam nas Definições) e entra no modo coach.
 */
export async function completeCoachSetup(): Promise<Result> {
  const uid = (await auth())?.user?.id;
  if (!uid) return fail('common.errors.unauthorized');
  if (!(await db.coachProfile.findUnique({ where: { userId: uid }, select: { userId: true } }))) return fail();
  const now = new Date();
  const data = { coachMode: true, onboardedAt: now, releaseSeen: CURRENT_RELEASE };
  await db.$transaction([
    db.fitnessPrefs.upsert({ where: { userId: uid }, create: { userId: uid, ...data }, update: data }),
    db.user.updateMany({ where: { id: uid, onboardedAt: null }, data: { onboardedAt: now } }),
  ]);
  cookies().delete(COACH_JOIN_COOKIE);
  revalidatePath('/', 'layout');
  return { ok: true };
}

/** Guia do modo coach (R67): este ecrã já foi visto (ou saltado). */
export async function markCoachTourSeen(screen: string): Promise<Result> {
  const uid = (await auth())?.user?.id;
  if (!uid) return fail('common.errors.unauthorized');
  const p = z.enum(COACH_TOURS).safeParse(screen);
  if (!p.success) return fail();
  await db.fitnessPrefs.updateMany({ where: { userId: uid, NOT: { coachToursSeen: { has: p.data } } }, data: { coachToursSeen: { push: p.data } } });
  return { ok: true };
}

/**
 * «Pedir o plano pago» no Hoje do coach (R67): regista o pedido (uma vez) e avisa os admins por push. O admin ativa-o
 * em Admin › Coaches, o que limpa o pedido.
 */
export async function requestCoachPlan(): Promise<Result> {
  const uid = (await auth())?.user?.id;
  if (!uid) return fail('common.errors.unauthorized');
  const [profile, ent] = await Promise.all([db.coachProfile.findUnique({ where: { userId: uid }, select: { paid: true } }), getEntitlements(uid)]);
  if (!profile) return fail();
  if (profile.paid && ent.plan === 'PREMIUM') return { ok: true };
  const { count } = await db.coachProfile.updateMany({ where: { userId: uid, paidRequestedAt: null }, data: { paidRequestedAt: new Date() } });
  if (count) {
    const [admins, name] = await Promise.all([db.user.findMany({ where: { email: { in: adminEmails() } }, select: { id: true } }), displayName(uid)]);
    // Área interna (admin): texto em PT-PT no código.
    await Promise.all(admins.map((a) => pushToUser(a.id, { title: 'Pedido de plano pago', body: `${name} (coach) quer o plano pago.`, url: '/admin/coaches', tag: 'coach-plan' }).catch(() => 0)));
  }
  revalidatePath('/coach');
  revalidatePath('/admin/coaches');
  return { ok: true };
}
