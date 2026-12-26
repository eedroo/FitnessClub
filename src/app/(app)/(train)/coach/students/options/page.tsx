import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import Link from '@/components/ui/Link';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { getCoachContext } from '@/lib/coach/server';
import { coachAlertSettings } from '@/lib/coach/area';
import { BodyHeader } from '@/components/body/BodyHeader';
import { GlassCard } from '@/components/ui/GlassCard';
import { CoachAlertsForm } from '@/components/coach/CoachAlertsForm';
import { FeatureRequestForm } from '@/components/feedback/FeatureRequestForm';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.studentsMenu');
  return { title: t('optionsTitle') };
}

/** R58 — Saíram da lista de Alunos para o menu «…»: alertas, conversas antigas e pedir uma funcionalidade (cada um com âncora). */
export default async function CoachStudentsOptionsPage() {
  const { userId } = await bodyPage();
  const ctx = await getCoachContext(userId);
  if (!ctx.profile || !ctx.visible) notFound();
  const [t, tm, alerts, archives] = await Promise.all([
    getTranslations('coach.students'),
    getTranslations('coach.studentsMenu'),
    coachAlertSettings(userId),
    db.coachLink.findMany({
      where: { coachId: userId, status: 'ENDED', consentAt: { not: null }, messages: { some: {} } },
      orderBy: { endedAt: 'desc' },
      take: 20,
      select: { id: true, student: { select: { name: true, socialProfile: { select: { displayName: true } } } } },
    }),
  ]);
  return (
    <>
      <BodyHeader title={tm('optionsTitle')} backHref="/coach/students" backLabel={tm('back')} historyBack />
      <div className="mg-body-shell__main mg-todo-page">
        <div id="alerts">
          <GlassCard title={t('alertsForm.title')}>
            <CoachAlertsForm initial={alerts} />
          </GlassCard>
        </div>
        <section id="archives" className="mg-todo-group" aria-labelledby="archives-title">
          <h2 id="archives-title" className="mg-todo-group__title">
            {t('archives')}
          </h2>
          {archives.length ? (
            <div className="mg-coach-chips">
              {archives.map((a) => (
                <Link key={a.id} href={`/chat/${a.id}`} className="mg-coach-chips__chip">
                  {a.student.socialProfile?.displayName || a.student.name || '—'}
                </Link>
              ))}
            </div>
          ) : (
            <p className="mg-todo-group__done">{tm('archivesEmpty')}</p>
          )}
        </section>
        <div id="request">
          <GlassCard title={t('requestTitle')}>
            <FeatureRequestForm fromCoach defaultCategory="COACH" />
          </GlassCard>
        </div>
      </div>
    </>
  );
}
