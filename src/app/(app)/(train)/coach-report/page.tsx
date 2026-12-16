import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { getCoachContext } from '@/lib/coach/server';
import { displayName } from '@/lib/coach/notify';
import { aiVisibleToStudent } from '@/lib/coach/permissions';
import { pendingWeekPlan } from '@/lib/coach/week-plan-server';
import { doneVolume } from '@/lib/fitness/volume-done';
import { addDays, formatDateRange, fromDbDate, toDbDate, todayInTz } from '@/lib/dates';
import { upcomingWeekStart } from '@/lib/weeks';
import { BodyHeader } from '@/components/body/BodyHeader';
import { MuscleVolume } from '@/components/body/MuscleVolume';
import { WeekPlanForm } from '@/components/coach/WeekPlanForm';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.report');
  return { title: t('title') };
}

/**
 * Relatório da semana que o aluno recebe do coach: a mensagem aprovada pelo coach, o volume por músculo dessa semana
 * (ou dos últimos 7 dias) e, se o coach perguntou, o formulário «que dias vais treinar na próxima semana?».
 */
export default async function CoachReportPage() {
  const { userId, locale } = await bodyPage();
  const ctx = await getCoachContext(userId);
  if (!ctx.studentLink) redirect('/corpo');
  const link = ctx.studentLink;
  const [t, tf, td, coachName, me, retro, plan] = await Promise.all([
    getTranslations('coach.report'),
    getTranslations('coach.weekPlan'),
    getTranslations('fitness.profile.days'),
    displayName(link.coachId),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
    db.aiRequest.findFirst({
      where: { userId, kind: 'COACH_RETRO', status: 'DONE', approvedAt: { not: null, gte: new Date(Date.now() - 14 * 86_400_000) } },
      orderBy: { approvedAt: 'desc' },
      select: { result: true, approvedAt: true, weekStart: true },
    }),
    pendingWeekPlan(userId),
  ]);
  const today = todayInTz(me?.timezone ?? 'UTC');
  const message = retro && aiVisibleToStudent(retro) ? (retro.result as { message?: string } | null)?.message : null;
  // A semana do relatório (domingo a sábado); sem relatório, os últimos 7 dias.
  const from = message && retro?.weekStart ? fromDbDate(retro.weekStart) : addDays(today, -6);
  const to = message && retro?.weekStart ? addDays(from, 6) : today;
  const nextWeek = upcomingWeekStart(today);
  const [volume, answered] = await Promise.all([
    doneVolume(userId, from, to),
    plan ? null : db.coachWeekPlan.findUnique({ where: { linkId_weekStart: { linkId: link.id, weekStart: toDbDate(nextWeek) } }, select: { days: true, answeredAt: true } }),
  ]);
  return (
    <>
      <BodyHeader title={t('title')} backHref="/corpo" backLabel={t('back')} />
      <div className="mg-body-shell__main">
        {/* Pedido dos dias por responder: logo no topo (o aviso abre aqui, haja ou não relatório da semana). */}
        {plan && <WeekPlanForm planId={plan.id} initial={plan.days} coachName={coachName} weekLabel={formatDateRange(plan.weekStart, addDays(plan.weekStart, 6), locale)} />}
        {message ? (
          <section className="mg-body-card mg-coach-report__message">
            <span className="mg-coach-comments__who">{t('from', { name: coachName })}</span>
            <p className="mg-coach-comments__text">{message}</p>
          </section>
        ) : (
          <p className="mg-coach-hint">{t('noMessage', { name: coachName })}</p>
        )}
        <h2 className="mg-body-section-title">{t('volumeTitle')}</h2>
        <p className="mg-coach-hint">
          {formatDateRange(from, to, locale)} · {t('volumeMeta', { sessions: volume.sessions, sets: volume.totalSets })}
        </p>
        <MuscleVolume volume={volume} emptyText={t('volumeEmpty')} caption={t('volumeCaption')} />
        {plan ? null : answered?.answeredAt ? (
          <section className="mg-body-card mg-week-plan">
            <h2 className="mg-week-plan__title">{tf('answeredTitle', { week: formatDateRange(nextWeek, addDays(nextWeek, 6), locale) })}</h2>
            <p className="mg-coach-hint">{answered.days.length ? answered.days.map((d) => td(`long.${d}`)).join(' · ') : tf('none')}</p>
          </section>
        ) : null}
      </div>
    </>
  );
}
