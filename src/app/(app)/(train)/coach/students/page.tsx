import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { appUrl } from '@/lib/env';
import { bodyPage } from '@/lib/fitness/page';
import { getCoachContext } from '@/lib/coach/server';
import { activeStudentCount, coachInviteBlock, currentInvite } from '@/lib/coach/links';
import { coachAlertSettings, coachStudents } from '@/lib/coach/area';
import { STUDENT_FILTERS, STUDENT_SORTS, type StudentFilter, type StudentSort } from '@/lib/coach/stats';
import { BodyHeader } from '@/components/body/BodyHeader';
import { GlassCard } from '@/components/ui/GlassCard';
import { CoachTabs } from '@/components/coach/CoachTabs';
import { CoachInviteCard } from '@/components/coach/CoachInviteCard';
import { CoachStudentList } from '@/components/coach/CoachStudentList';
import { CoachAlertsForm } from '@/components/coach/CoachAlertsForm';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.area');
  return { title: t('tabs.students') };
}

/** Área do coach › Alunos: lista com ordenação e filtro, convite e alertas configuráveis. */
export default async function CoachStudentsPage({ searchParams }: { searchParams: { sort?: string; filter?: string } }) {
  const { userId } = await bodyPage();
  const ctx = await getCoachContext(userId);
  if (!ctx.profile || !ctx.visible) notFound();
  const sort: StudentSort = (STUDENT_SORTS as string[]).includes(searchParams.sort ?? '') ? (searchParams.sort as StudentSort) : 'alerts';
  const filter: StudentFilter = (STUDENT_FILTERS as string[]).includes(searchParams.filter ?? '') ? (searchParams.filter as StudentFilter) : 'all';
  const [t, ta, tn, rows, block, used, invite, alerts] = await Promise.all([
    getTranslations('coach.students'),
    getTranslations('coach.area'),
    getTranslations('fitness.nav'),
    coachStudents(userId, { sort, filter }),
    coachInviteBlock(userId),
    activeStudentCount(userId),
    currentInvite(userId),
    coachAlertSettings(userId),
  ]);
  const base = appUrl().replace(/\/$/, '');
  const href = (p: { sort?: string; filter?: string }) => `/coach/students?sort=${p.sort ?? sort}&filter=${p.filter ?? filter}`;
  const chips = (label: string, items: string[], current: string, key: 'sort' | 'filter') => (
    <div className="mg-coach-chips" role="group" aria-label={label}>
      <span className="mg-coach-chips__label">{label}</span>
      {items.map((i) => (
        <Link key={i} href={href({ [key]: i })} className={i === current ? 'mg-coach-chips__chip mg-coach-chips__chip--on' : 'mg-coach-chips__chip'} aria-current={i === current ? 'true' : undefined}>
          {t(`${key}.${i}`)}
        </Link>
      ))}
    </div>
  );
  return (
    <>
      <BodyHeader title={ta('title')} backHref="/corpo" backLabel={tn('body')} />
      <div className="mg-body-shell__main">
        <CoachTabs active="students" />
        {chips(t('sortLabel'), STUDENT_SORTS, sort, 'sort')}
        {chips(t('filterLabel'), STUDENT_FILTERS, filter, 'filter')}
        {rows.length ? <CoachStudentList rows={rows} end /> : <p className="mg-coach-hint">{used ? t('filteredEmpty') : ta('noStudents')}</p>}
        <GlassCard title={ta('inviteTitle')}>
          <CoachInviteCard url={`${base}/c/${invite.token}`} code={invite.code} block={block} used={used} seats={ctx.profile.seats} />
        </GlassCard>
        <GlassCard title={t('alertsForm.title')}>
          <CoachAlertsForm initial={alerts} />
        </GlassCard>
      </div>
    </>
  );
}
