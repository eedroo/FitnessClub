import { getTranslations } from 'next-intl/server';
import { HeartPulse } from 'lucide-react';
import type { CoachAnamnesis, TrainingProfile } from '@prisma/client';
import { anamnesisState, healthFlags } from '@/lib/coach/anamnesis';
import { RequestAnamnesisButton } from './RequestAnamnesisButton';

/** Ficha → anamnese: perfil de treino e saúde (destacada quando há algo a ter em conta). Só para o coach. */
export async function AnamnesisView({
  studentId,
  profile,
  health,
  locale,
}: {
  studentId: string;
  profile: TrainingProfile | null;
  health: CoachAnamnesis | null;
  locale: string;
}) {
  const [t, tp] = await Promise.all([getTranslations('coach.anamnesis'), getTranslations('fitness.profile')]);
  const state = anamnesisState(health);
  const dayName = (d: number) => new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(new Date(Date.UTC(2026, 10, 1 + d)));
  const rows: [string, string | null][] = profile
    ? [
        [t('view.goals'), profile.goals.map((g) => tp(`goals.${g}` as never)).join(', ') || null],
        [t('view.level'), tp(`levels.${profile.level}.name` as never)],
        [t('view.equipment'), profile.equipment.map((e) => tp(`equipment.${e}.name` as never)).join(', ') || null],
        [t('view.days'), profile.trainingDays.map(dayName).join(', ') || (profile.daysPerWeek ? t('view.perWeek', { n: profile.daysPerWeek }) : null)],
        [t('view.minutes'), profile.sessionMinutes ? `${profile.sessionMinutes} min` : null],
        [t('view.wishes'), profile.wishes],
        [t('view.avoid'), profile.avoid],
      ]
    : [];
  const flagged = healthFlags(health);
  return (
    <section className="mg-anamnesis-view">
      {state === 'missing' && <p className="mg-coach-status mg-coach-status--pending">{t('view.missing')}</p>}
      {state === 'requested' && <p className="mg-coach-status mg-coach-status--pending">{t('view.requested')}</p>}
      {health?.completedAt && (
        <div className={flagged ? 'mg-anamnesis-view__health mg-anamnesis-view__health--flag' : 'mg-anamnesis-view__health'}>
          <h3 className="mg-anamnesis-view__title">
            <HeartPulse size={18} aria-hidden="true" /> {t('healthTitle')}
          </h3>
          <dl className="mg-anamnesis-view__list">
            {(['injuries', 'limitations', 'conditions'] as const).map((k) => (
              <div key={k}>
                <dt>{t(`fields.${k}`)}</dt>
                <dd>{health[k] || t('view.none')}</dd>
              </div>
            ))}
            <div>
              <dt>{t('fields.clearance')}</dt>
              <dd>{health.clearance ? t(`clearance.${health.clearance}`) : t('view.none')}</dd>
            </div>
            {health.notes && (
              <div>
                <dt>{t('fields.notes')}</dt>
                <dd>{health.notes}</dd>
              </div>
            )}
          </dl>
        </div>
      )}
      {rows.length > 0 && (
        <dl className="mg-anamnesis-view__list">
          {rows
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
        </dl>
      )}
      <RequestAnamnesisButton studentId={studentId} disabled={state === 'requested'} />
    </section>
  );
}
