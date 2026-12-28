import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { getConfig } from '@/lib/config/server';
import { getEntitlements } from '@/lib/entitlements/server';
import { coachLimits } from '@/lib/entitlements/limits';
import { PlanNotice } from '@/components/body/PlanNotice';
import { CoachPlanRequest } from './CoachPlanRequest';

/**
 * R67 — Plano no Hoje do coach, com «Pedir o plano pago» (o admin recebe o aviso e ativa em Admin › Coaches). Aparece
 * enquanto falta o plano pago de coach ou o dos treinos do próprio (não é o caso de quem entra por convite, R68); com os dois ativos, fica o aviso do plano normal.
 */
export async function CoachPlanCard({ userId }: { userId: string }) {
  const [profile, ent, cfg, t, tn] = await Promise.all([
    db.coachProfile.findUnique({ where: { userId }, select: { paid: true, paidRequestedAt: true } }),
    getEntitlements(userId),
    getConfig(),
    getTranslations('coach.planCard'),
    getTranslations('plan.notice'),
  ]);
  if (!profile) return null;
  if (profile.paid && ent.plan === 'PREMIUM') return <PlanNotice userId={userId} />;
  const limits = coachLimits(profile.paid, cfg);
  return (
    <aside className="mg-plan-notice" aria-label={tn('label')} data-tour="coach-plan">
      <p className="mg-plan-notice__eyebrow">{tn('eyebrow')}</p>
      <h2 className="mg-plan-notice__title">{profile.paid ? t('personalTitle') : t('coachTitle')}</h2>
      {profile.paid ? (
        <>
          <p className="mg-plan-notice__text">{tn('coachPaid', { ai: limits.aiPerMonth })}</p>
          <p className="mg-plan-notice__text">{t('personalText')}</p>
          <ul className="mg-plan-notice__list">
            <li>{tn('freePrograms', { n: cfg.paywall.freePrograms })}</li>
            <li>{tn('freeWorkouts', { n: cfg.paywall.freeWorkoutsPerProgram })}</li>
            <li>{tn('freeExercises', { n: cfg.paywall.freeCustomExercises })}</li>
            <li>{tn('freeCharts', { n: cfg.paywall.freeChartMonths })}</li>
          </ul>
        </>
      ) : (
        <p className="mg-plan-notice__text">{tn('coachFree', { library: limits.library ?? 0, ai: limits.aiPerMonth, seats: limits.seats ?? 0 })}</p>
      )}
      <CoachPlanRequest requested={!!profile.paidRequestedAt} />
    </aside>
  );
}
