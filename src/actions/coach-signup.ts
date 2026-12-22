'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { getConfig } from '@/lib/config/server';
import { COACH_JOIN_COOKIE } from '@/auth.config';
import { signupInviteFor } from '@/lib/coach/signup-invite-server';

type Result = { ok: true } | { ok: false; error: string };
const fail = (error = 'common.errors.generic'): Result => ({ ok: false, error });

/**
 * «Aceitar convite» para se tornar coach (R37): gasta o convite (uma vez, numa transação) e cria o perfil de coach
 * PENDING (beta, plano pago, como os acrescentados pelo admin). A seguir a pessoa envia ali o documento profissional.
 */
export async function acceptCoachSignup(token: string): Promise<Result> {
  const uid = (await auth())?.user?.id;
  if (!uid) return fail('common.errors.unauthorized');
  if (!z.string().min(20).max(80).safeParse(token).success) return fail('coach.join.invite.errors.invalid');
  if ((await signupInviteFor(token, uid)).view !== 'accept') return fail('coach.join.invite.errors.invalid');
  const cfg = await getConfig();
  const done = await db.$transaction(async (tx) => {
    const { count } = await tx.coachSignupInvite.updateMany({ where: { token, usedAt: null, revokedAt: null }, data: { usedAt: new Date(), usedById: uid } });
    if (count !== 1) return false; // dois cliques ou duas pessoas ao mesmo tempo: só um gasta o convite
    await tx.coachProfile.upsert({
      where: { userId: uid },
      create: { userId: uid, beta: true, paid: true, seats: cfg.coach.defaultSeats },
      update: { beta: true, paid: true },
    });
    return true;
  });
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
