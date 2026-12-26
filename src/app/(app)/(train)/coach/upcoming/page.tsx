import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import Link from '@/components/ui/Link';
import { bodyPage } from '@/lib/fitness/page';
import { getCoachContext } from '@/lib/coach/server';
import { coachStudents, upcomingWorkouts } from '@/lib/coach/area';
import { formatDayMonth, formatWeekdayShort, type DateISO } from '@/lib/dates';
import { BodyHeader } from '@/components/body/BodyHeader';
import { Avatar } from '@/components/social/Avatar';
import { AskWeekDaysButton } from '@/components/coach/AskWeekDaysButton';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.area');
  return { title: t('upcomingTitle') };
}

/** R57 — Próximos 7 dias (saiu do Hoje, que agora mostra só uma linha): treinos por dia, pelos dias confirmados no fecho semanal ou pelos habituais. */
export default async function CoachUpcomingPage() {
  const { userId, locale } = await bodyPage();
  const ctx = await getCoachContext(userId);
  if (!ctx.profile || !ctx.visible) notFound();
  const [t, td, rows] = await Promise.all([getTranslations('coach.area'), getTranslations('coach.todo'), coachStudents(userId)]);
  const upcoming = await upcomingWorkouts(rows, 7);
  const byDay = new Map<DateISO, typeof upcoming>();
  for (const u of upcoming) byDay.set(u.date, [...(byDay.get(u.date) ?? []), u]);
  return (
    <>
      <BodyHeader title={t('upcomingTitle')} backHref="/coach" backLabel={td('back')} historyBack />
      <div className="mg-body-shell__main mg-todo-page">
        {byDay.size ? (
          <ul className="mg-coach-upcoming">
            {[...byDay.entries()].map(([date, list]) => (
              <li key={date} className="mg-coach-upcoming__group">
                <span className="mg-coach-upcoming__day">
                  {formatWeekdayShort(date, locale)} {formatDayMonth(date, locale)}
                </span>
                <ul className="mg-coach-upcoming__people">
                  {list.map((u) => (
                    <li key={u.studentId}>
                      <Link href={`/coach/students/${u.studentId}?tab=workouts`} className="mg-coach-upcoming__row">
                        <Avatar name={u.name} url={u.avatarUrl} size={28} />
                        <span className="mg-coach-upcoming__what">
                          {u.name}
                          {u.workout && <span className="mg-coach-hint"> · {u.workout}</span>}
                        </span>
                        {u.confirmed && <span className="mg-coach-list__confirmed">{t('confirmed')}</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mg-coach-hint">{rows.length ? t('upcomingEmpty') : t('noStudents')}</p>
        )}
        {rows.length > 0 && (
          <>
            <p className="mg-coach-hint">{t('askAllHint')}</p>
            <AskWeekDaysButton />
          </>
        )}
      </div>
    </>
  );
}
