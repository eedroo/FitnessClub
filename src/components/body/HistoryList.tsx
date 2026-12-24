import Link from '@/components/ui/Link';
import { getTranslations } from 'next-intl/server';
import { ChevronRight, Trophy } from 'lucide-react';
import { formatMonthName, formatMonthYear, formatWeekdayShort, type DateISO } from '@/lib/dates';
import type { AppLocale } from '@/i18n/locales';
import type { SessionListItem } from '@/lib/fitness/queries';
import type { ActivityListItem } from '@/lib/activities/queries';
import { effortBand } from '@/lib/activities/types';
import { totalTime, type HistoryType, type MonthTotals } from '@/lib/fitness/history';
import { ActivityIcon } from '@/components/activities/ActivityIcon';
import { HistoryCalendar } from './HistoryCalendar';

type Entry =
  | { kind: 'session'; key: string; date: DateISO; startedAt: string; s: SessionListItem }
  | { kind: 'activity'; key: string; date: DateISO; startedAt: string; a: ActivityListItem };

/**
 * R53 — Sessões por mês: o primeiro mês num cartão com os totais (treinos, atividades, tempo) e «Calendário»; os
 * outros com uma linha de totais. Os totais vêm agregados da base de dados (`monthTotals`), por isso continuam certos
 * com mais de 200 sessões num mês. Cada linha: dia, nome, séries e tempo, troféu com os recordes ou o ícone da atividade.
 */
export async function HistoryList({
  sessions,
  activities,
  totals,
  type,
  locale,
  today,
  trained,
  prs,
}: {
  sessions: SessionListItem[];
  activities: ActivityListItem[];
  totals: Map<string, MonthTotals>;
  type: HistoryType;
  locale: AppLocale;
  today: DateISO;
  trained: DateISO[];
  prs: Record<string, number>;
}) {
  const [t, ts, ta] = await Promise.all([getTranslations('fitness.timeline'), getTranslations('fitness.sessions'), getTranslations('activities')]);
  const entries: Entry[] = [
    ...sessions.map((s) => ({ kind: 'session' as const, key: `s-${s.id}`, date: s.date, startedAt: s.startedAt, s })),
    ...activities.map((a) => ({ kind: 'activity' as const, key: `a-${a.id}`, date: a.date as DateISO, startedAt: a.startedAt, a })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.startedAt.localeCompare(a.startedAt));
  if (!entries.length) return <p className="mg-body-empty">{type === 'workouts' ? t('emptyWorkouts') : type === 'activities' ? t('emptyActivities') : ts('empty')}</p>;

  const months = new Map<string, Entry[]>();
  for (const e of entries) months.set(e.date.slice(0, 7), [...(months.get(e.date.slice(0, 7)) ?? []), e]);
  const thisYear = today.slice(0, 4);
  const monthTitle = (k: string) => (k.slice(0, 4) === thisYear ? formatMonthName : formatMonthYear)(Number(k.slice(0, 4)), Number(k.slice(5, 7)), locale);
  const time = (sec: number) => {
    const v = totalTime(sec);
    return v.unit === 'h' ? t('hours', { n: v.n }) : t('minutes', { n: v.n });
  };
  const km = (m: number) => ta('km', { km: new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(m / 1000) });

  const row = (e: Entry) => {
    const day = Number(e.date.slice(8, 10));
    const dow = formatWeekdayShort(e.date, locale);
    if (e.kind === 'session') {
      const n = prs[e.s.id] ?? 0;
      return (
        <Link href={`/sessions/${e.s.id}`} className="mg-history-row">
          <span className="mg-history-row__date" aria-hidden="true">
            <span className="mg-history-row__day">{day}</span>
            <span className="mg-history-row__dow">{dow}</span>
          </span>
          <span className="mg-history-row__text">
            <span className="mg-history-row__name">{e.s.name ?? ts('free')}</span>
            <span className="mg-history-row__meta">
              <span className="mg-visually-hidden">{dow} {day}, </span>
              {t('meta', { sets: ts('sets', { n: e.s.sets }), time: t('minutes', { n: Math.max(1, Math.round(e.s.durationSec / 60)) }) })}
            </span>
          </span>
          {n > 0 && (
            <span className="mg-history-row__prs">
              <Trophy size={14} strokeWidth={2} aria-hidden="true" />
              <span aria-hidden="true">{n}</span>
              <span className="mg-visually-hidden">{t('prs', { n })}</span>
            </span>
          )}
          <ChevronRight className="mg-history-row__chevron" size={18} aria-hidden="true" />
        </Link>
      );
    }
    const a = e.a;
    const first = a.distanceMeters != null ? km(a.distanceMeters) : a.effort ? ta(`effortBands.${effortBand(a.effort)}`) : null;
    const mins = t('minutes', { n: Math.max(1, Math.round(a.durationSec / 60)) });
    return (
      <Link href={`/activities/${a.id}`} className="mg-history-row">
        <span className="mg-history-row__date" aria-hidden="true">
          <span className="mg-history-row__day">{day}</span>
          <span className="mg-history-row__dow">{dow}</span>
        </span>
        <span className="mg-history-row__text">
          <span className="mg-history-row__name">{ta(`types.${a.type}`)}</span>
          <span className="mg-history-row__meta">
            <span className="mg-visually-hidden">{dow} {day}, </span>
            {first ? t('meta', { sets: first, time: mins }) : mins}
          </span>
        </span>
        <ActivityIcon type={a.type} />
        <ChevronRight className="mg-history-row__chevron" size={18} aria-hidden="true" />
      </Link>
    );
  };

  return (
    <>
      {[...months.entries()].map(([k, list], i) => {
        const tot = totals.get(k) ?? { workouts: 0, activities: 0, sec: 0 };
        // Na linha compacta, sem os zeros («2 atividades, 2 h» e não «0 treinos, …»).
        const parts = [type !== 'activities' && tot.workouts > 0 && t('workoutsN', { n: tot.workouts }), type !== 'workouts' && tot.activities > 0 && t('activitiesN', { n: tot.activities }), time(tot.sec)].filter(Boolean);
        return (
          <section key={k} className="mg-history__month" aria-label={monthTitle(k)}>
            {i === 0 ? (
              <div className="mg-history__card">
                <div className="mg-history__card-head">
                  <h2 className="mg-history__card-title">{monthTitle(k)}</h2>
                  <HistoryCalendar today={today} trained={trained} />
                </div>
                <dl className="mg-history__totals">
                  {type !== 'activities' && (
                    <div>
                      <dt>{t('workoutsLabel', { n: tot.workouts })}</dt>
                      <dd>{tot.workouts}</dd>
                    </div>
                  )}
                  {type !== 'workouts' && (
                    <div>
                      <dt>{t('activitiesLabel', { n: tot.activities })}</dt>
                      <dd>{tot.activities}</dd>
                    </div>
                  )}
                  <div>
                    <dt>{t('total')}</dt>
                    <dd>{time(tot.sec)}</dd>
                  </div>
                </dl>
              </div>
            ) : (
              <header className="mg-history__head">
                <h2 className="mg-history__title">{monthTitle(k)}</h2>
                <p className="mg-history__line">{parts.join(', ')}</p>
              </header>
            )}
            <ul className="mg-history__list">
              {list.map((e) => (
                <li key={e.key}>{row(e)}</li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
