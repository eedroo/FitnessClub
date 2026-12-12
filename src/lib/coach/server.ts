import 'server-only';
import { cache } from 'react';
import { db } from '@/lib/db';
import { COACH_FLAG } from './flag';
import { notFound } from 'next/navigation';
import { canCoachRead, coachModeActive, coachModuleVisible } from './permissions';

/**
 * Contexto do Módulo Coach para quem está a ver (uma leitura por pedido): o perfil de coach, o vínculo ativo
 * como aluno e se o módulo lhe é visível (escondido / beta / todos).
 */
export const getCoachContext = cache(async (userId: string) => {
  const [flag, profile, studentLink, prefs] = await Promise.all([
    db.featureFlag.findUnique({ where: { key: COACH_FLAG }, select: { rollout: true } }),
    db.coachProfile.findUnique({ where: { userId }, select: { status: true, seats: true, beta: true, country: true, paid: true } }),
    db.coachLink.findFirst({
      where: { studentId: userId, status: 'ACTIVE', consentAt: { not: null } },
      select: { id: true, coachId: true, studentId: true, status: true, consentAt: true, plannedDays: true, coach: { select: { coachProfile: { select: { beta: true } } } } },
    }),
    db.fitnessPrefs.findUnique({ where: { userId }, select: { coachMode: true } }),
  ]);
  const rollout = flag?.rollout ?? 'HIDDEN';
  const visible = coachModuleVisible(rollout, { isBetaCoach: !!profile?.beta, hasBetaCoach: !!studentLink?.coach.coachProfile?.beta });
  const coachMode = coachModeActive(!!prefs?.coachMode, !!profile, visible);
  return { rollout, visible, profile, studentLink, coachMode };
});

/**
 * Página do coach sobre um aluno: só com vínculo ativo entre os dois e consentimento (senão 404, sem revelar nada).
 * Lê de novo a cada pedido: um vínculo terminado corta o acesso logo.
 */
export async function requireStudentAccess(coachId: string, studentId: string) {
  const link = await db.coachLink.findFirst({
    where: { coachId, studentId, status: 'ACTIVE' },
    select: { id: true, coachId: true, studentId: true, status: true, consentAt: true, plannedDays: true, acceptedAt: true, wantsProgram: true },
  });
  if (!canCoachRead(coachId, studentId, link)) notFound();
  return link!;
}
