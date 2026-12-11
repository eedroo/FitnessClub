import 'server-only';
import { cache } from 'react';
import { db } from '@/lib/db';
import { COACH_FLAG } from './flag';
import { coachModuleVisible } from './permissions';

/**
 * Contexto do Módulo Coach para quem está a ver (uma leitura por pedido): o perfil de coach, o vínculo ativo
 * como aluno e se o módulo lhe é visível (escondido / beta / todos).
 */
export const getCoachContext = cache(async (userId: string) => {
  const [flag, profile, studentLink] = await Promise.all([
    db.featureFlag.findUnique({ where: { key: COACH_FLAG }, select: { rollout: true } }),
    db.coachProfile.findUnique({ where: { userId }, select: { status: true, seats: true, beta: true, country: true } }),
    db.coachLink.findFirst({
      where: { studentId: userId, status: 'ACTIVE', consentAt: { not: null } },
      select: { id: true, coachId: true, studentId: true, status: true, consentAt: true, plannedDays: true, coach: { select: { coachProfile: { select: { beta: true } } } } },
    }),
  ]);
  const rollout = flag?.rollout ?? 'HIDDEN';
  const visible = coachModuleVisible(rollout, { isBetaCoach: !!profile?.beta, hasBetaCoach: !!studentLink?.coach.coachProfile?.beta });
  return { rollout, visible, profile, studentLink };
});
