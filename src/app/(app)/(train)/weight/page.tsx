import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { getWeightData } from '@/lib/body/queries';
import { formatDeltaKg, formatGramsAsKg } from '@/lib/weight';
import { isAppLocale, intlLocale } from '@/i18n/locales';
import { WellbeingConsentCard } from '@/components/account/WellbeingConsentCard';
import { BodyHeader } from '@/components/body/BodyHeader';
import { WeightChart } from '@/components/body/WeightChart';
import { chartWindow } from '@/lib/entitlements/server';
import { compareDates } from '@/lib/dates';
import { WeightEntrySheet } from '@/components/body/WeightEntrySheet';
import { WeightList } from '@/components/body/WeightList';
import { BodyGoalCard } from '@/components/body/BodyGoalCard';
import { BodyGoalSheet } from '@/components/body/BodyGoalSheet';
import Link from '@/components/ui/Link';
import { displayName } from '@/lib/coach/notify';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('body.weight');
  return { title: t('title') };
}

/** Peso: média desta semana, gráfico M · 6M · A, objectivo, registos e lembrete. `?new=1` abre o registo. */
export default async function WeightRoute({ searchParams }: { searchParams: { new?: string } }) {
  const { userId } = await bodyPage();
  const [t, raw, user] = await Promise.all([
    getTranslations('body.weight'),
    getLocale(),
    db.user.findUnique({ where: { id: userId }, select: { wellbeingConsentAt: true } }),
  ]);
  if (!user?.wellbeingConsentAt) {
    return (
      <>
        <BodyHeader title={t('title')} backHref="/corpo" backLabel={t('back')} historyBack />
        <div className="mg-body-shell__main">
          <WellbeingConsentCard consentedOn={null} />
        </div>
      </>
    );
  }
  const loc = intlLocale(isAppLocale(raw) ? raw : 'pt-PT');
  const d = await getWeightData(userId);
  const win = await chartWindow(userId, d.today);
  const chartPoints = win.from ? d.points.filter((p) => compareDates(p.date, win.from!) >= 0) : d.points;
  const kg = (g: number) => formatGramsAsKg(g, loc);
  // O coach pediu uma foto de acompanhamento: o registo abre com o aviso.
  const photoAsk = await db.coachLink.findFirst({ where: { studentId: userId, status: 'ACTIVE', consentAt: { not: null }, photoRequestedAt: { not: null } }, select: { coachId: true } });
  // Com coach ativo, o ritmo da meta é ele que define.
  const coachLink = await db.coachLink.findFirst({ where: { studentId: userId, status: 'ACTIVE', consentAt: { not: null } }, select: { coachId: true } });
  const coachName = coachLink ? await displayName(coachLink.coachId) : null;
  const photoHint = photoAsk ? t('photoRequested', { name: await displayName(photoAsk.coachId) }) : null;
  return (
    <>
      <BodyHeader title={t('title')} backHref="/corpo" backLabel={t('back')} historyBack />
      <div className="mg-body-shell__main">
        <section className="mg-body-card mg-weight-card" aria-label={t('weekAverage')}>
          <span className="mg-weight-card__label">{t('weekAverage')}</span>
          <span className="mg-weight-card__value">{d.thisWeekAvg != null ? t('kg', { kg: kg(d.thisWeekAvg) }) : '–'}</span>
          {d.thisWeekAvg != null && d.lastWeekAvg != null && (
            <span className="mg-weight-card__delta">{t('vsLastWeek', { delta: formatDeltaKg(d.thisWeekAvg - d.lastWeekAvg, loc) })}</span>
          )}
          {d.thisWeekAvg != null && <span className="mg-weight-card__delta">{t('fromWeighIns', { n: d.thisWeekCount })}</span>}
        </section>
        <WeightChart points={chartPoints} today={d.today} targetGrams={d.goal?.targetGrams ?? null} limitMonths={win.months} />
        <div className="mg-body-sheet__actions">
          <WeightEntrySheet today={d.today} autoOpen={searchParams.new === '1'} lastKg={d.last ? kg(d.last.grams) : ''} userId={userId} photoHint={photoHint} />
          <BodyGoalSheet
            current={d.goal ? { direction: d.goal.direction, weeklyRateGrams: d.goal.weeklyRateGrams, targetKg: d.goal.targetGrams != null ? kg(d.goal.targetGrams) : '' } : null}
            coachName={coachName}
          />
        </div>
        {d.goal && d.status && <BodyGoalCard goal={d.goal} status={d.status} />}
        <Link href="/corpo#evolucao" className="mg-btn mg-btn--subtle mg-btn--block">
          {t('photosLink')}
        </Link>
        <h2 className="mg-body-section-title">{t('entries')}</h2>
        <WeightList points={d.points} />
      </div>
    </>
  );
}
