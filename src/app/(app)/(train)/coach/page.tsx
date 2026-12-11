import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { appUrl } from '@/lib/env';
import { bodyPage } from '@/lib/fitness/page';
import { getCoachContext } from '@/lib/coach/server';
import { activeStudentCount, coachInviteBlock, currentInvite } from '@/lib/coach/links';
import { BodyHeader } from '@/components/body/BodyHeader';
import { GlassCard } from '@/components/ui/GlassCard';
import { CoachInviteCard } from '@/components/coach/CoachInviteCard';
import { EndLinkButton } from '@/components/coach/EndLinkButton';
import { Avatar } from '@/components/social/Avatar';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.area');
  return { title: t('title') };
}

/** Área do coach (a partir do Eu): convidar alunos e a lista de alunos. */
export default async function CoachAreaPage() {
  const { userId } = await bodyPage();
  const ctx = await getCoachContext(userId);
  if (!ctx.profile || !ctx.visible) notFound();
  const [t, tn, block, used, invite, links] = await Promise.all([
    getTranslations('coach.area'),
    getTranslations('fitness.nav'),
    coachInviteBlock(userId),
    activeStudentCount(userId),
    currentInvite(userId),
    db.coachLink.findMany({
      where: { coachId: userId, status: 'ACTIVE' },
      orderBy: { acceptedAt: 'desc' },
      select: { id: true, studentId: true, acceptedAt: true, student: { select: { name: true, socialProfile: { select: { displayName: true, avatarUrl: true } } } } },
    }),
  ]);
  const base = appUrl().replace(/\/$/, '');
  return (
    <>
      <BodyHeader title={t('title')} backHref="/corpo" backLabel={tn('body')} />
      <div className="mg-body-shell__main">
        <GlassCard title={t('inviteTitle')}>
          <CoachInviteCard url={`${base}/c/${invite.token}`} code={invite.code} block={block} used={used} seats={ctx.profile.seats} />
        </GlassCard>
        <h2 className="mg-body-section-title">{t('studentsTitle')}</h2>
        {links.length ? (
          <ul className="mg-program-list">
            {links.map((l) => {
              const name = l.student.socialProfile?.displayName || l.student.name || '—';
              return (
                <li key={l.id} className="mg-coach-student">
                  <Avatar name={name} url={l.student.socialProfile?.avatarUrl ?? null} size={40} />
                  <Link href={`/coach/students/${l.studentId}`} className="mg-coach-student__name">
                    {name}
                  </Link>
                  <EndLinkButton linkId={l.id} side="coach" name={name} />
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mg-coach-hint">{t('noStudents')}</p>
        )}
      </div>
    </>
  );
}
