import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { getCoachContext } from '@/lib/coach/server';
import { displayName } from '@/lib/coach/notify';
import { pendingWeekPlans } from '@/lib/coach/week-plan-server';
import { addDays, formatDateRange, toDbDate, todayInTz, fromDbDate } from '@/lib/dates';
import { upcomingWeekStart, weekStartOf, weekdayIndex } from '@/lib/weeks';
import { BodyHeader } from '@/components/body/BodyHeader';
import { WeekPlanForm } from '@/components/coach/WeekPlanForm';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.weekPlan');
  return { title: t('pageTitle') };
}

/**
 * Planeamento da semana (R34), separado do relatório: o coach perguntou que dias o aluno vai treinar, nesta semana
 * (quem chegou a meio da semana) ou na seguinte. Na semana em curso, os dias que já passaram não se escolhem.
 */
export default async function CoachPlanPage() {
  const { userId, locale } = await bodyPage();
  const ctx = await getCoachContext(userId);
  if (!ctx.studentLink) redirect('/corpo');
  const link = ctx.studentLink;
  const [t, td, coachName, me, pending] = await Promise.all([
    getTranslations('coach.weekPlan'),
    getTranslations('fitness.profile.days'),
    displayName(link.coachId),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
    pendingWeekPlans(userId),
  ]);
  const today = todayInTz(me?.timezone ?? 'UTC');
  const current = weekStartOf(today);
  // As respostas já dadas para esta semana e a seguinte (para o aluno ver o que combinou).
  const answered = await db.coachWeekPlan.findMany({
    where: { linkId: link.id, answeredAt: { not: null }, weekStart: { in: [toDbDate(current), toDbDate(upcomingWeekStart(today))] } },
    orderBy: { weekStart: 'asc' },
    select: { id: true, weekStart: true, days: true },
  });
  return (
    <>
      <BodyHeader title={t('pageTitle')} backHref="/" backLabel={t('back')} historyBack />
      <div className="mg-body-shell__main">
        {pending.map((p) => (
          <WeekPlanForm
            key={p.id}
            planId={p.id}
            initial={p.weekStart === current ? p.days.filter((d) => d >= weekdayIndex(today)) : p.days}
            minDay={p.weekStart === current ? weekdayIndex(today) : 0}
            coachName={coachName}
            weekLabel={formatDateRange(p.weekStart, addDays(p.weekStart, 6), locale)}
            thisWeek={p.weekStart === current}
          />
        ))}
        {answered.map((a) => {
          const start = fromDbDate(a.weekStart);
          return (
            <section key={a.id} className="mg-body-card mg-week-plan">
              <h2 className="mg-week-plan__title">{t('answeredTitle', { week: formatDateRange(start, addDays(start, 6), locale) })}</h2>
              <p className="mg-coach-hint">{a.days.length ? a.days.map((d) => td(`long.${d}`)).join(' · ') : t('none')}</p>
            </section>
          );
        })}
        {!pending.length && !answered.length && <p className="mg-coach-hint">{t('nothing', { name: coachName })}</p>}
      </div>
    </>
  );
}
