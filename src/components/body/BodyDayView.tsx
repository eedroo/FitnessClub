import { getLocale, getTranslations } from 'next-intl/server';
import { formatLongDate } from '@/lib/dates';
import { isAppLocale } from '@/i18n/locales';
import type { DayPageData } from '@/lib/body/queries';
import type { DateISO } from '@/lib/dates';
import { GlassCard } from '@/components/ui/GlassCard';
import { BodyHeader } from './BodyHeader';
import { DayStrip } from './DayStrip';
import { DayMetrics } from './DayMetrics';
import { SetDetails } from './SetDetails';
import { SessionRow } from './SessionSummary';
import { StartSessionButton } from './StartSessionButton';
import { compareTotals } from '@/lib/fitness/progress';
import Link from '@/components/ui/Link';
import { ActivityRow } from '@/components/activities/ActivityRow';

/** Tab Dia: faixa da semana, métricas, detalhe das séries e sessões; sem treino, "Dia de descanso". */
export async function BodyDayView({ data, trained }: { data: DayPageData; trained: DateISO[] }) {
  const [t, ta, raw] = await Promise.all([getTranslations('fitness.day'), getTranslations('activities'), getLocale()]);
  const locale = isAppLocale(raw) ? raw : 'pt-PT';
  const activities = data.activities.length ? (
    <>
      <h2 className="mg-body-section-title">{ta('ofDay')}</h2>
      <ul className="mg-session-list">
        {data.activities.map((a) => (
          <li key={a.id}>
            <ActivityRow activity={a} locale={locale} showDate={false} />
          </li>
        ))}
      </ul>
    </>
  ) : null;
  const addActivity = (
    <Link href={data.date === data.today ? '/activities/new' : `/activities/new?date=${data.date}`} className="mg-btn mg-btn--subtle mg-btn--block">
      {ta('add')}
    </Link>
  );
  return (
    <>
      <BodyHeader title={data.date === data.today ? t('today') : formatLongDate(data.date, locale)} />
      <div className="mg-body-shell__main">
        <DayStrip date={data.date} today={data.today} week={data.week} trained={trained} />
        {data.stats ? (
          <>
            <DayMetrics
              stats={data.stats}
              compare={data.comparison ? compareTotals(data.comparison.current, data.comparison.previous) : null}
              compareDates={data.comparison?.dates}
              compareTime={data.comparison?.duration}
            />
            {/* Partilhar o dia de treino na comunidade (com foto, fica em carrossel). */}
            <Link href={`/feed/new?share=day:${data.date}`} className="mg-btn mg-btn--subtle mg-btn--block">
              {t('share')}
            </Link>
            <GlassCard title={t('details')}>
              <SetDetails details={data.details} />
            </GlassCard>
            <h2 className="mg-body-section-title">{t('sessions')}</h2>
            <ul className="mg-session-list">
              {data.sessions.map((s) => (
                <li key={s.id}>
                  <SessionRow
                    session={{ id: s.id, name: s.name, date: data.date, startedAt: s.startedAt, durationSec: s.durationSec ?? 0, sets: s.sets }}
                  />
                </li>
              ))}
            </ul>
            {activities}
            {addActivity}
          </>
        ) : (
          <>
            {activities ?? <p className="mg-body-empty">{t('rest')}</p>}
            {data.date === data.today && <StartSessionButton workoutId={null} label={t('start')} />}
            {addActivity}
          </>
        )}
      </div>
    </>
  );
}
