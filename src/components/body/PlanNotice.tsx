import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { getConfig } from '@/lib/config/server';
import { getEntitlements } from '@/lib/entitlements/server';
import { coachLimits } from '@/lib/entitlements/limits';
import { PlanNoticeDismiss } from './PlanNoticeDismiss';

/**
 * Aviso do plano, uma vez (até tocar em «Entendido»): grátis com os limites, ou premium e de onde vem; para quem é
 * coach, também o plano de coach (biblioteca e gerações pela IA).
 */
export async function PlanNotice({ userId }: { userId: string }) {
  const [prefs, ent, cfg, coach, t] = await Promise.all([
    db.fitnessPrefs.findUnique({ where: { userId }, select: { planNoticeAt: true } }),
    getEntitlements(userId),
    getConfig(),
    db.coachProfile.findUnique({ where: { userId }, select: { paid: true, status: true } }),
    getTranslations('plan.notice'),
  ]);
  if (prefs?.planNoticeAt) return null;
  const free = ent.plan === 'FREE';
  const source = ent.proSources.includes('COACH_LINK') ? 'coach' : 'other';
  const limits = coach ? coachLimits(coach.paid, cfg) : null;
  return (
    <aside className={free ? 'mg-plan-notice' : 'mg-plan-notice mg-plan-notice--premium'} aria-label={t('label')}>
      <p className="mg-plan-notice__eyebrow">{t('eyebrow')}</p>
      <h2 className="mg-plan-notice__title">{free ? t('freeTitle') : t('premiumTitle')}</h2>
      {free ? (
        <ul className="mg-plan-notice__list">
          <li>{t('freePrograms', { n: cfg.paywall.freePrograms })}</li>
          <li>{t('freeWorkouts', { n: cfg.paywall.freeWorkoutsPerProgram })}</li>
          <li>{t('freeExercises', { n: cfg.paywall.freeCustomExercises })}</li>
          <li>{t('freeCharts', { n: cfg.paywall.freeChartMonths })}</li>
          {cfg.ai.usersEnabled && <li>{t('freeAi')}</li>}
        </ul>
      ) : (
        <p className="mg-plan-notice__text">{t(source === 'coach' ? 'premiumCoach' : cfg.ai.usersEnabled ? 'premiumText' : 'premiumTextNoAi')}</p>
      )}
      {limits && (
        <p className="mg-plan-notice__text">
          {limits.library === null ? t('coachPaid', { ai: limits.aiPerMonth }) : t('coachFree', { library: limits.library, ai: limits.aiPerMonth, seats: limits.seats ?? 0 })}
        </p>
      )}
      <PlanNoticeDismiss label={t('ok')} />
    </aside>
  );
}
