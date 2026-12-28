import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Bell, CalendarDays, ChevronRight } from 'lucide-react';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { getCoachContext } from '@/lib/coach/server';
import { coachStudents, upcomingWorkouts } from '@/lib/coach/area';
import { getConfig } from '@/lib/config/server';
import { addDays, fromDbDate, todayInTz, toDbDate } from '@/lib/dates';
import { planningWeekStart, weekStartOf } from '@/lib/weeks';
import { intlLocale } from '@/i18n/locales';
import { BodyHeader } from '@/components/body/BodyHeader';
import { CoachPlanCard } from '@/components/coach/CoachPlanCard';
import { CoachStatusCard } from '@/components/coach/CoachStatusCard';
import { AutoRefresh } from '@/components/coach/AutoRefresh';
import { CoachWeeklyCard } from '@/components/coach/CoachWeeklyCard';
import { CoachTodoList } from '@/components/coach/CoachTodoList';
import { CoachTodayWorkouts } from '@/components/coach/CoachTodayWorkouts';
import { AskWeekDaysRow } from '@/components/coach/AskWeekDaysRow';
import { coachTodo } from '@/lib/coach/todo-server';
import { TODO_VISIBLE } from '@/lib/coach/todo';
import { todayWorkouts } from '@/lib/coach/today';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.area');
  return { title: t('title') };
}

/**
 * Área do coach › Hoje (R57): data, sino dos Avisos e a frase com quantos alunos treinam hoje; Por tratar (três e
 * «Ver as N»); Treinos de hoje (feito / por comentar / Lembrar, mais os dos dois dias anteriores por comentar); resumo
 * da semana; Próximos 7 dias e Pedir os dias em linha. Os lugares do plano estão nos Alunos. Atualiza-se só enquanto a
 * página está aberta (intervalo da config).
 */
export default async function CoachAreaPage({ searchParams }: { searchParams: { treinos?: string } }) {
  const { userId, locale } = await bodyPage();
  const ctx = await getCoachContext(userId);
  if (!ctx.profile || !ctx.visible) notFound();
  const [t, rows, cfg, td, me, unseenNotices] = await Promise.all([
    getTranslations('coach.area'),
    coachStudents(userId),
    getConfig(),
    getTranslations('coach.todo'),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
    db.coachNotice.count({ where: { coachId: userId, seenAt: null } }),
  ]);
  const tz = me?.timezone ?? 'UTC';
  const oldest = rows.reduce((m, r) => (r.today < m ? r.today : m), rows[0]?.today ?? '9999-12-31');
  // Número fixo de consultas, seja qual for o número de alunos: Por tratar, sessões dos últimos três dias e a rotação.
  const [todo, recent, upcoming] = await Promise.all([
    coachTodo(userId, undefined, rows),
    rows.length
      ? db.fitnessSession.findMany({
          where: { userId: { in: rows.map((r) => r.studentId) }, endedAt: { not: null }, date: { gte: toDbDate(addDays(oldest, -2)) } },
          orderBy: { endedAt: 'desc' },
          take: 200,
          select: { id: true, userId: true, date: true, startedAt: true, endedAt: true, workout: { select: { name: true } }, _count: { select: { coachComments: true } } },
        })
      : Promise.resolve([]),
    upcomingWorkouts(rows, 7, true),
  ]);
  const plannedWorkout = new Map(upcoming.filter((u) => u.today).map((u) => [u.studentId, u.workout]));
  const workouts = todayWorkouts(
    rows.map((r) => ({ studentId: r.studentId, linkId: r.linkId, name: r.name, avatarUrl: r.avatarUrl, today: r.today, plannedToday: r.stats.plannedToday, trainedToday: r.stats.trainedToday, remindedToday: r.remindedToday, muted: r.muted })),
    recent.map((s) => ({ id: s.id, userId: s.userId, date: fromDbDate(s.date), durationSec: Math.round((s.endedAt!.getTime() - s.startedAt.getTime()) / 1000), workout: s.workout?.name ?? null, comments: s._count.coachComments })),
    plannedWorkout,
  );
  const nextCount = upcoming.filter((u) => !u.today).length;
  // Quem ainda não respondeu aos dias da semana a planear (R60: esta semana ao domingo e à segunda, senão a seguinte).
  const missingDays = rows.filter((r) => !r.weekPlans.some((p) => p.weekStart === planningWeekStart(r.today) && p.answeredAt)).length;
  const planNow = rows.length ? planningWeekStart(rows[0]!.today) === weekStartOf(rows[0]!.today) : false;
  const today = todayInTz(tz);
  const dateLine = new Intl.DateTimeFormat(intlLocale(locale), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(toDbDate(today));
  const bell = (
    <Link href="/coach/notices" className="mg-body-header__icon mg-coach-today__bell" data-tour="coach-notices" aria-label={unseenNotices ? td('noticesNew', { n: unseenNotices }) : td('notices')}>
      <Bell size={24} strokeWidth={1.75} aria-hidden="true" />
      {unseenNotices > 0 && (
        <span className="mg-coach-today__badge" aria-hidden="true">
          {unseenNotices > 9 ? '9+' : unseenNotices}
        </span>
      )}
    </Link>
  );
  return (
    <>
      <BodyHeader title={dateLine} eyebrow actions={bell} settings={false} />
      <AutoRefresh seconds={cfg.coach.panelPollSec} />
      <div className="mg-body-shell__main mg-coach-today">
        <h1 className="mg-today__title">{rows.length ? t('trainToday', { n: workouts.total }) : t('noStudentsTitle')}</h1>
        <CoachStatusCard userId={userId} />
        <CoachPlanCard userId={userId} />
        {!rows.length && ctx.profile.status === 'VERIFIED' && (
          <Link href="/coach/students" className="mg-btn mg-btn--subtle mg-btn--block">
            {t('inviteFirst')}
          </Link>
        )}
        {/* R56: Por tratar (as três primeiras e «Ver as N»). Os Avisos estão no sino. */}
        <section className="mg-todo-group" aria-labelledby="coach-todo-title" data-tour="coach-todo">
          <h2 id="coach-todo-title" className="mg-todo-group__title">
            {td('title')}
            {todo.waiting.length > 0 && <span className="mg-todo-group__count">{todo.waiting.length}</span>}
          </h2>
          {todo.waiting.length ? (
            <>
              <CoachTodoList items={todo.waiting.slice(0, TODO_VISIBLE)} mode="compact" locale={locale} tz={tz} />
              <Link href="/coach/todo" className="mg-todo-group__more">
                {td('seeAll', { n: todo.waiting.length })}
              </Link>
            </>
          ) : (
            <p className="mg-todo-group__done">{td('allDone')}</p>
          )}
          {todo.fromStudent.length > 0 && (
            <Link href="/coach/todo?list=student" className="mg-todo-group__more">
              {td('askedLink', { n: todo.fromStudent.length })}
            </Link>
          )}
        </section>
        {rows.length > 0 && <CoachTodayWorkouts items={workouts.items} total={workouts.total} done={workouts.done} showAll={searchParams.treinos === 'all'} />}
        {rows.length > 0 && <CoachWeeklyCard coachId={userId} names={new Map(rows.map((r) => [r.studentId, r.name]))} />}
        {rows.length > 0 && (
          <div className="mg-coach-today__rows">
            <Link href="/coach/upcoming" className="mg-coach-today__row">
              <span className="mg-coach-today__icon" aria-hidden="true">
                <CalendarDays size={20} />
              </span>
              <span className="mg-todo__body">
                <span className="mg-todo__title">{t('upcomingTitle')}</span>
                <span className="mg-todo__sub">{nextCount ? t('upcomingCount', { n: nextCount }) : t('upcomingEmpty')}</span>
              </span>
              <ChevronRight size={20} className="mg-coach-today__chevron" aria-hidden="true" />
            </Link>
            <AskWeekDaysRow sub={missingDays ? t('daysMissing', { n: missingDays }) : t(planNow ? 'daysAllAnsweredNow' : 'daysAllAnswered')} />
          </div>
        )}
      </div>
    </>
  );
}
