import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { displayName } from '@/lib/coach/notify';
import { doneVolume } from '@/lib/fitness/volume-done';
import { addDays, formatDateRange, formatMonthYear, fromDbDate, toDbDate, todayInTz } from '@/lib/dates';
import { BodyHeader } from '@/components/body/BodyHeader';
import { RefreshCoachTasks } from '@/components/coach/RefreshCoachTasks';
import { MuscleVolume } from '@/components/body/MuscleVolume';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.reports');
  return { title: t('title') };
}

/**
 * Um relatório do coach (R34). Semanal: a mensagem e as séries por músculo dessa semana (até hoje, se ainda decorre).
 * Mensal: o texto, os pontos de foco e os treinos do mês. Abrir marca-o como visto; fica guardado em «Os meus relatórios».
 */
export default async function CoachReportPage({ params }: { params: { id: string } }) {
  const { userId, locale } = await bodyPage();
  const r = await db.coachReport.findUnique({
    where: { id: params.id.slice(0, 40) },
    select: { id: true, studentId: true, kind: true, periodStart: true, text: true, focus: true, seenAt: true, link: { select: { coachId: true } } },
  });
  if (!r || r.studentId !== userId) notFound();
  if (!r.seenAt) await db.coachReport.update({ where: { id: r.id }, data: { seenAt: new Date() } });
  const [t, tr, coachName, me] = await Promise.all([
    getTranslations('coach.reports'),
    getTranslations('coach.report'),
    displayName(r.link.coachId),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
  ]);
  const today = todayInTz(me?.timezone ?? 'UTC');
  const start = fromDbDate(r.periodStart);
  const weekly = r.kind === 'WEEKLY';
  const end = weekly ? addDays(start, 6) : addDays(`${addDays(start, 32).slice(0, 7)}-01`, -1);
  const to = end < today ? end : today;
  const period = weekly ? formatDateRange(start, end, locale) : formatMonthYear(Number(start.slice(0, 4)), Number(start.slice(5, 7)), locale);
  const volume = weekly ? await doneVolume(userId, start, to) : null;
  const sessions = weekly ? 0 : await db.fitnessSession.count({ where: { userId, endedAt: { not: null }, date: { gte: toDbDate(start), lte: toDbDate(end) } } });
  return (
    <>
      <BodyHeader title={t(weekly ? 'weeklyTitle' : 'monthlyTitle')} backHref="/" backLabel={t('title')} historyBack />
      {!r.seenAt && <RefreshCoachTasks />}
      <div className="mg-body-shell__main">
        <p className="mg-coach-hint">{period}</p>
        <section className="mg-body-card mg-coach-report__message">
          <span className="mg-coach-comments__who">{tr('from', { name: coachName })}</span>
          <p className="mg-coach-comments__text">{r.text}</p>
          {r.focus.length > 0 && (
            <>
              <h2 className="mg-reports__focus-title">{t('focus')}</h2>
              <ul className="mg-coach-ai__list">
                {r.focus.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </>
          )}
        </section>
        {volume ? (
          <>
            <h2 className="mg-body-section-title">{tr('volumeTitle')}</h2>
            <p className="mg-coach-hint">
              {formatDateRange(start, to, locale)} · {tr('volumeMeta', { sessions: volume.sessions, sets: volume.totalSets })}
            </p>
            <MuscleVolume volume={volume} emptyText={volume.sessions ? tr('volumeNoSets', { n: volume.sessions }) : tr('volumeEmpty')} caption={tr('volumeCaption')} />
          </>
        ) : (
          <p className="mg-coach-hint">{t('monthSessions', { n: sessions })}</p>
        )}
      </div>
    </>
  );
}
