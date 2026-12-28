import 'server-only';
import { randomBytes } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { getConfig } from '@/lib/config/server';
import { SIGNUP_TOKEN_RE, signupInviteView, type SignupInviteView } from './signup-invite';

/** Convites para se tornar coach (R37): leitura e criação. As regras de quem vê o quê estão em `signup-invite.ts`. */
export async function signupInviteFor(token: string, viewerId: string | null): Promise<{ view: SignupInviteView; hasDocument: boolean; inviteeName: string | null }> {
  const invite = SIGNUP_TOKEN_RE.test(token)
    ? await db.coachSignupInvite.findUnique({ where: { token }, select: { usedAt: true, usedById: true, revokedAt: true, inviteeName: true } })
    : null;
  const profile = viewerId ? await db.coachProfile.findUnique({ where: { userId: viewerId }, select: { status: true, documentId: true } }) : null;
  return { view: signupInviteView(invite, viewerId, profile?.status ?? null), hasDocument: !!profile?.documentId, inviteeName: invite?.inviteeName ?? null };
}

export async function createSignupInvite(adminId: string, note: string | null, inviteeName: string | null): Promise<string> {
  const token = randomBytes(24).toString('base64url');
  await db.coachSignupInvite.create({ data: { token, note, inviteeName, createdById: adminId } });
  return token;
}

/**
 * Quem o admin convida para coach entra com tudo (R68): além do plano pago de coach, o Premium da conta, sem fim. É uma
 * liberação manual como as outras: o admin tira-a na ficha da pessoa. `User.plan` é só o espelho.
 */
export async function grantInvitedPremium(tx: Prisma.TransactionClient, uid: string): Promise<void> {
  const now = new Date();
  await tx.proGrant.updateMany({ where: { userId: uid, source: 'MANUAL', revokedAt: null }, data: { revokedAt: now } });
  await tx.proGrant.create({ data: { userId: uid, source: 'MANUAL', note: 'Convite para coach' } });
  await tx.user.updateMany({ where: { id: uid, plan: 'FREE' }, data: { planSince: now } });
  await tx.user.update({ where: { id: uid }, data: { plan: 'PREMIUM', planSource: 'MANUAL', planExpiresAt: null, premiumRequestedAt: null } });
}

/**
 * Aceitar o convite em nome de `uid` (R67): gasta-o (uma vez, numa transação), cria o perfil de coach PENDING (beta,
 * plano pago e Premium, como os acrescentados pelo admin) e liga o modo coach, que passa a ser o modo por omissão da conta.
 * Usa-se ao criar conta ou entrar a partir do link e no botão «Aceitar convite» (quem já tinha sessão).
 */
export async function acceptSignupInvite(token: string, uid: string): Promise<boolean> {
  if ((await signupInviteFor(token, uid)).view !== 'accept') return false;
  const cfg = await getConfig();
  return db.$transaction(async (tx) => {
    const { count } = await tx.coachSignupInvite.updateMany({ where: { token, usedAt: null, revokedAt: null }, data: { usedAt: new Date(), usedById: uid } });
    if (count !== 1) return false; // dois cliques ou duas pessoas ao mesmo tempo: só um gasta o convite
    await tx.coachProfile.upsert({
      where: { userId: uid },
      create: { userId: uid, beta: true, paid: true, seats: cfg.coach.defaultSeats },
      update: { beta: true, paid: true, paidRequestedAt: null },
    });
    await grantInvitedPremium(tx, uid);
    await tx.fitnessPrefs.upsert({ where: { userId: uid }, create: { userId: uid, coachMode: true }, update: { coachMode: true } });
    return true;
  });
}
