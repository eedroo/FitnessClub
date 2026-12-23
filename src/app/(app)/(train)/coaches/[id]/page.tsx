import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { canViewCoachProfile } from '@/lib/coach/permissions';
import { BodyHeader } from '@/components/body/BodyHeader';
import { CoachProfileView } from '@/components/coach/CoachProfileView';
import { EndLinkButton } from '@/components/coach/EndLinkButton';
import { coachRedirectFor } from '@/lib/coach/public-profile';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.profile');
  return { title: t('title') };
}

/**
 * Perfil do coach: bio e galeria. R48: passa para `/u/[handle]` só quando esse perfil abre para quem vê e mostra o
 * Sobre (onde fica «Terminar ligação»); sem @, com bloqueio ou sem verificação, fica esta página. Para o próprio coach
 * é a pré-visualização do Sobre, com «Editar bio e fotos» (o `/u/` dele volta ao Eu). O aluno com vínculo ativo encontra aqui, de forma discreta, «Terminar ligação»;
 * o próprio coach vê como os alunos o veem, com o atalho para editar.
 */
export default async function CoachProfilePage({ params }: { params: { id: string } }) {
  const { userId } = await bodyPage();
  const coachId = params.id.slice(0, 40);
  const [t, coach, links] = await Promise.all([
    getTranslations('coach.profile'),
    db.user.findUnique({
      where: { id: coachId },
      select: { name: true, socialProfile: { select: { displayName: true, avatarUrl: true } }, coachProfile: { select: { status: true, bio: true, gallery: true } } },
    }),
    db.coachLink.findMany({ where: { coachId, studentId: userId }, select: { id: true, coachId: true, studentId: true, status: true, consentAt: true } }),
  ]);
  if (!coach?.coachProfile || !canViewCoachProfile(userId, coachId, links)) notFound();
  const to = await coachRedirectFor(userId, coachId);
  if (to) redirect(to);
  const name = coach.socialProfile?.displayName || coach.name || '—';
  const active = links.find((l) => l.status === 'ACTIVE' && l.consentAt);
  const self = userId === coachId;
  return (
    <>
      <BodyHeader title={t('title')} backHref={self ? '/settings#coach' : '/corpo'} backLabel={t('back')} />
      <div className="mg-body-shell__main">
        <CoachProfileView
          coach={{ name, avatarUrl: coach.socialProfile?.avatarUrl ?? null, verified: coach.coachProfile.status === 'VERIFIED', bio: coach.coachProfile.bio, gallery: coach.coachProfile.gallery }}
        />
        {self && coach.coachProfile.status === 'VERIFIED' && <p className="mg-coach-hint">{t('previewNote')}</p>}
        {self && (
          <Link href="/settings#coach" className="mg-btn mg-btn--ghost">
            {t('edit')}
          </Link>
        )}
        {active && (
          <div className="mg-coach-profile__end">
            <p className="mg-coach-hint">{t('endHint')}</p>
            <EndLinkButton linkId={active.id} side="student" name={name} subtle afterHref="/corpo" />
          </div>
        )}
      </div>
    </>
  );
}
