import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { getCoachContext } from '@/lib/coach/server';
import { coachStudents, upcomingWorkouts } from '@/lib/coach/area';
import { getConfig } from '@/lib/config/server';
import { addDays, formatDayMonth, formatWeekdayShort, fromDbDate, toDbDate, type DateISO } from '@/lib/dates';
import { formatClock } from '@/lib/fitness/session';
import { BodyHeader } from '@/components/body/BodyHeader';
import { CoachTabs } from '@/components/coach/CoachTabs';
import { PlanNotice } from '@/components/body/PlanNotice';
import { CoachStudentList } from '@/components/coach/CoachStudentList';
import { AutoRefresh } from '@/components/coach/AutoRefresh';
import { CoachWeeklyCard } from '@/components/coach/CoachWeeklyCard';
import { CoachTodoList } from '@/components/coach/CoachTodoList';
import { coachTodo } from '@/lib/coach/todo-server';
import { TODO_VISIBLE } from '@/lib/coach/todo';
import { AskWeekDaysButton } from '@/components/coach/AskWeekDaysButton';
import { Avatar } from '@/components/social/Avatar';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.area');
  return { title: t('title') };
}

/**
 * Área do coach › Hoje: contadores, quem tem treino planeado hoje ou alertas (com «Lembrar de treinar»), os treinos
 * recentes para comentar e os próximos treinos (7 dias, pelos dias confirmados no fecho semanal ou os habituais). Atualiza-se só enquanto a página está aberta (intervalo da config).
 */
export default async function CoachAreaPage() {
  const { userId, locale } = await bodyPage();
  const ctx = await getCoachContext(userId);
  if (!ctx.profile || !ctx.visible) notFound();
  const [t, tn, rows, cfg, openTickets, td, me, unseenNotices] = await Promise.all([
    getTranslations('coach.area'),
    getTranslations('fitness.nav'),
    coachStudents(userId),
    getConfig(),
    db.coachTicket.count({ where: { status: 'OPEN', link: { coachId: userId, status: 'ACTIVE', consentAt: { not: null } } } }),
    getTranslations('coach.todo'),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
    db.coachNotice.count({ where: { coachId: userId, seenAt: null } }),
  ]);
  // R56: «Por tratar» (a mesma função da página e da ficha), com as linhas de alunos já carregadas.
  const todo = await coachTodo(userId, undefined, rows);
  const focus = rows.filter((r) => r.stats.plannedToday || r.stats.alerts.length > 0);
  const names = new Map(rows.map((r) => [r.studentId, r.name]));
  const oldest = rows.reduce((m, r) => (r.today < m ? r.today : m), rows[0]?.today ?? '9999-12-31');
  const recent = rows.length
    ? await db.fitnessSession.findMany({
        where: { userId: { in: rows.map((r) => r.studentId) }, endedAt: { not: null }, date: { gte: toDbDate(addDays(oldest, -2)) } },
        orderBy: { endedAt: 'desc' },
        take: 20,
        select: { id: true, userId: true, date: true, startedAt: true, endedAt: true, workout: { select: { name: true } }, _count: { select: { coachComments: true } } },
      })
    : [];
  // Próximos treinos, agrupados por dia (o dia local de cada aluno).
  const upcoming = await upcomingWorkouts(rows, 7);
  const byDay = new Map<DateISO, typeof upcoming>();
  for (const u of upcoming) byDay.set(u.date, [...(byDay.get(u.date) ?? []), u]);
  const counters = [
    { key: 'students', value: t('counters.studentsValue', { n: rows.length, seats: ctx.profile.seats }) },
    { key: 'plannedToday', value: String(rows.filter((r) => r.stats.plannedToday).length) },
    { key: 'trainedToday', value: String(rows.filter((r) => r.stats.trainedToday).length) },
    { key: 'alerts', value: String(rows.filter((r) => r.stats.alerts.length > 0).length) },
    { key: 'tickets', value: String(openTickets), href: '/coach/tickets' },
  ];
  return (
    <>
      <BodyHeader title={t('title')} backHref={ctx.coachMode ? undefined : '/corpo'} backLabel={tn('body')} />
      <AutoRefresh seconds={cfg.coach.panelPollSec} />
      <div className="mg-body-shell__main">
        <CoachTabs active="today" hidden={ctx.coachMode} />
        <PlanNotice userId={userId} />
        <dl className="mg-coach-counters">
          {counters.map((c) => (
            <div key={c.key} className="mg-coach-counters__item">
              <dt>{t(`counters.${c.key}`)}</dt>
              <dd>{'href' in c && c.href ? <Link href={c.href}>{c.value}</Link> : c.value}</dd>
            </div>
          ))}
        </dl>
        {/* R56: Por tratar (as três primeiras e «Ver as N») e Avisos. Os prazos de revisão (R54) estão aqui. */}
        <section className="mg-todo-group" aria-labelledby="coach-todo-title">
          <h2 id="coach-todo-title" className="mg-todo-group__title">
            {td('title')}
            {todo.waiting.length > 0 && <span className="mg-todo-group__count">{todo.waiting.length}</span>}
          </h2>
          {todo.waiting.length ? (
            <>
              <CoachTodoList items={todo.waiting.slice(0, TODO_VISIBLE)} mode="compact" locale={locale} tz={me?.timezone ?? 'UTC'} />
              <Link href="/coach/todo" className="mg-todo-group__more">
                {td('seeAll', { n: todo.waiting.length })}
              </Link>
            </>
          ) : (
            <p className="mg-todo-group__done">{td('allDone')}</p>
          )}
          <Link href="/coach/notices" className="mg-todo-group__more">
            {unseenNotices ? td('noticesNew', { n: unseenNotices }) : td('notices')}
          </Link>
        </section>
        {rows.length > 0 && <CoachWeeklyCard coachId={userId} names={names} />}
        <h2 className="mg-body-section-title">{t('todayTitle')}</h2>
        {focus.length ? <CoachStudentList rows={focus} remind /> : <p className="mg-coach-hint">{rows.length ? t('todayEmpty') : t('noStudents')}</p>}
        <h2 className="mg-body-section-title">{t('recentTitle')}</h2>
        {recent.length ? (
          <ul className="mg-coach-programs__list">
            {recent.map((s) => (
              <li key={s.id}>
                <Link href={`/coach/students/${s.userId}/sessions/${s.id}`} className="mg-session-row">
                  <span className="mg-session-row__text">
                    <span className="mg-session-row__name">{names.get(s.userId)}</span>
                    <span className="mg-session-row__meta">
                      {s.workout?.name ?? t('freeWorkout')}
                      {s._count.coachComments ? ` · ${t('commented')}` : ''}
                    </span>
                  </span>
                  <span className="mg-session-row__time">
                    {formatDayMonth(fromDbDate(s.date), locale)} · {formatClock(Math.round((s.endedAt!.getTime() - s.startedAt.getTime()) / 1000))}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mg-coach-hint">{t('recentEmpty')}</p>
        )}
        <h2 className="mg-body-section-title">{t('upcomingTitle')}</h2>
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
