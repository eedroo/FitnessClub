import { cache } from 'react';
import { db } from '@/lib/db';
import { auth } from '@/auth';
import { isAdminEmail } from '@/lib/admin';
import { getEntitlements } from '@/lib/entitlements/server';
import { getFitnessPrefs, getTrainingProfile } from '@/lib/fitness/queries';
import { toProfileData, weeklyFrequency } from '@/lib/fitness/profile';
import { getCoachContext } from '@/lib/coach/server';
import type { SettingsAccount } from './rows';

/**
 * R81 — O que a lista das Definições e as suas páginas precisam, lido uma vez por pedido (`cache`): a lista vive no
 * layout e a página aberta ao lado relê o mesmo sem repetir as consultas.
 */
export const getSettingsData = cache(async (userId: string, email: string | null | undefined) => {
  const [entitlements, user, profileRow, coachCtx] = await Promise.all([
    getEntitlements(userId),
    db.user.findUnique({
      where: { id: userId },
      select: {
        name: true,
        email: true,
        locale: true,
        theme: true,
        timezone: true,
        emailVerifiedAt: true,
        wellbeingConsentAt: true,
        aiConsentAt: true,
        premiumRequestedAt: true,
        socialProfile: { select: { avatarUrl: true, displayName: true, inRanking: true, shareLevels: true } },
      },
    }),
    getTrainingProfile(userId),
    getCoachContext(userId),
  ]);
  const raw = await getFitnessPrefs(userId);
  // Sem linha ainda, os valores por defeito do schema.
  const prefs = {
    ...raw,
    aiWeeklyInsights: 'aiWeeklyInsights' in raw ? raw.aiWeeklyInsights : true,
    muteCoachReminders: 'muteCoachReminders' in raw ? raw.muteCoachReminders : false,
  };
  const profile = toProfileData(profileRow);
  const student = !!coachCtx.studentLink;
  const coachName =
    student && coachCtx.studentLink
      ? ((await db.user.findUnique({ where: { id: coachCtx.studentLink.coachId }, select: { name: true, socialProfile: { select: { displayName: true } } } })) ?? null)
      : null;
  const account: SettingsAccount = { admin: isAdminEmail(email), pro: entitlements.features.pro, coach: !!coachCtx.profile, student };
  return {
    entitlements,
    user,
    prefs,
    profileRow,
    days: profileRow ? weeklyFrequency(profile) : 0,
    coachCtx,
    coachName: coachName ? (coachName.socialProfile?.displayName ?? coachName.name) : null,
    account,
  };
});

/** Sessão + dados das Definições; null sem sessão. */
export async function settingsSession() {
  const session = await auth();
  if (!session?.user?.id) return null;
  return { session, data: await getSettingsData(session.user.id, session.user.email) };
}
