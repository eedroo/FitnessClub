import 'server-only';
import { randomBytes } from 'node:crypto';
import { db } from '@/lib/db';
import { SIGNUP_TOKEN_RE, signupInviteView, type SignupInviteView } from './signup-invite';

/** Convites para se tornar coach (R37): leitura e criação. As regras de quem vê o quê estão em `signup-invite.ts`. */
export async function signupInviteFor(token: string, viewerId: string | null): Promise<{ view: SignupInviteView; hasDocument: boolean }> {
  const invite = SIGNUP_TOKEN_RE.test(token)
    ? await db.coachSignupInvite.findUnique({ where: { token }, select: { usedAt: true, usedById: true, revokedAt: true } })
    : null;
  const profile = viewerId ? await db.coachProfile.findUnique({ where: { userId: viewerId }, select: { status: true, documentId: true } }) : null;
  return { view: signupInviteView(invite, viewerId, profile?.status ?? null), hasDocument: !!profile?.documentId };
}

export async function createSignupInvite(adminId: string, note: string | null): Promise<string> {
  const token = randomBytes(24).toString('base64url');
  await db.coachSignupInvite.create({ data: { token, note, createdById: adminId } });
  return token;
}
