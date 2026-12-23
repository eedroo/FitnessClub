import type { ReactNode } from 'react';
import { getLocale, getTranslations } from 'next-intl/server';
import Link from '@/components/ui/Link';
import { intlLocale, isAppLocale } from '@/i18n/locales';
import { compareTotals } from '@/lib/fitness/progress';
import type { DayPageData } from '@/lib/body/queries';
import type { TodayData } from '@/lib/fitness/today-server';
import type { BadgeId } from '@/lib/gamification/badges';
import type { DateISO } from '@/lib/dates';
import { ActivityRow } from '@/components/activities/ActivityRow';
import { BodyHeader } from './BodyHeader';
import { DayStrip } from './DayStrip';
import { DayMetrics } from './DayMetrics';
import { SessionRow } from './SessionSummary';
import { TodayHero, weekdayName } from './TodayHero';
import { TodayRecovery } from './TodayRecovery';
import { TodayAchievements } from './TodayAchievements';
import { DayComparison, type DayComparisonRow } from './DayComparison';
import { NextWorkout } from './NextWorkout';

/**
 * Hoje (`/`): a data, a frase grande e, conforme a situação, o cartão do treino (antes) ou o resumo do dia (depois).
 * Por baixo, sempre, a semana, as sessões e as atividades do dia.
 */
export async function TodayView({
  data,
  day,
  trained,
  prs,
  badges,
  compare,
  notice,
  tasks,
}: {
  data: TodayData;
  day: DayPageData;
  trained: DateISO[];
  prs: { exercise: string; weightGrams: number }[];
  badges: BadgeId[];
  compare: DayComparisonRow[];
  notice?: ReactNode;
  /** R49: «Do teu coach» (CoachTasks), por baixo do cartão do treino. */
  tasks?: ReactNode;
}) {
  const [t, tf, ta, raw] = await Promise.all([getTranslations('fitness.today'), getTranslations('fitness'), getTranslations('activities'), getLocale()]);
  const locale = isAppLocale(raw) ? raw : 'pt-PT';
  const loc = intlLocale(locale);
  const dateLine = new Intl.DateTimeFormat(loc, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${data.today}T00:00:00Z`));
  const w = (chunks: ReactNode) => <span className="mg-today__workout">{chunks}</span>;
  const name = data.card?.name;
  const title =
    data.state === 'planned' && name ? t.rich('title.planned', { workout: name, w })
    : data.state === 'in-progress' ? (data.active?.workout ? t.rich('title.inProgress', { workout: data.active.workout, w }) : t('title.inProgressFree'))
    : data.state === 'done' ? (data.doneName ? t.rich('title.done', { workout: data.doneName, w }) : t('title.doneFree'))
    : data.state === 'rest' ? t('title.rest')
    : data.state === 'no-days' && name ? t.rich('title.noDays', { workout: name, w })
    : t('title.noProgram');
  const before = data.state === 'planned' || data.state === 'rest' || data.state === 'no-days';
  const done = data.state === 'done' && day.stats;

  const strip = <DayStrip date={day.date} today={day.today} week={day.week} trained={trained} />;
  // A sessão em curso tem o seu cartão («Continuar treino»): a lista só tem as terminadas.
  const finished = day.sessions.filter((s) => s.durationSec != null);
  const sessions = finished.length ? (
    <>
      <h2 className="mg-body-section-title">{tf('day.sessions')}</h2>
      <ul className="mg-session-list">
        {finished.map((s) => (
          <li key={s.id}>
            <SessionRow session={{ id: s.id, name: s.name, date: day.date, startedAt: s.startedAt, durationSec: s.durationSec ?? 0, sets: s.sets }} />
          </li>
        ))}
      </ul>
    </>
  ) : null;
  const share = (
    <Link href={`/feed/new?share=day:${day.date}`} className="mg-btn mg-btn--subtle mg-btn--block">
      {t('share')}
    </Link>
  );

  return (
    <>
      <BodyHeader title={dateLine} eyebrow />
      <div className="mg-body-shell__main mg-today">
        {/* Nomes compridos ("Treino A — Peito e ombro") descem um tamanho para a frase caber em três linhas. */}
        <h1 data-tour="today-title" className={`mg-today__title${(data.doneName ?? data.active?.workout ?? name ?? '').length > 16 ? ' mg-today__title--long' : ''}`}>{title}</h1>
        {notice}
        {done ? (
          <>
            <div data-tour="today-metrics">
            <DayMetrics
              stats={day.stats!}
              compare={day.comparison ? compareTotals(day.comparison.current, day.comparison.previous) : null}
              compareDates={day.comparison?.dates}
              compareTime={day.comparison?.duration}
            />
            </div>
            {tasks}
            <TodayAchievements prs={prs} badges={badges} />
            {compare.length ? <DayComparison rows={compare} footer={share} /> : share}
            {data.card && data.programId && <NextWorkout name={data.card.name} date={data.nextDate} href={`/programs/${data.programId}`} />}
            {strip}
          </>
        ) : (
          <>
            <TodayHero data={data} />
            {tasks}
            {before && strip}
            {before && (
              <TodayRecovery
                items={data.recovery}
                title={data.state === 'rest' && data.nextDate && name ? t('recoveryFor', { day: weekdayName(data.nextDate, loc), workout: name }) : undefined}
              />
            )}
            {!before && strip}
          </>
        )}
        {sessions}
        {day.activities.length > 0 && (
          <>
            <h2 className="mg-body-section-title">{ta('ofDay')}</h2>
            <ul className="mg-session-list">
              {day.activities.map((a) => (
                <li key={a.id}>
                  <ActivityRow activity={a} locale={locale} showDate={false} />
                </li>
              ))}
            </ul>
          </>
        )}
        <Link href="/activities/new" className="mg-btn mg-btn--subtle mg-btn--block">
          {ta('add')}
        </Link>
      </div>
    </>
  );
}
