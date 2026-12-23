import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { bodyPage } from '@/lib/fitness/page';
import { normalizeHandle, relationship } from '@/lib/social/rules';
import { getProfileByHandle } from '@/lib/social/server';
import { BodyHeader } from '@/components/body/BodyHeader';
import { ProfileOverview } from '@/components/social/ProfileOverview';
import { ProfileMenu } from '@/components/social/ProfileMenu';
import { getCoachPublic } from '@/lib/coach/public-profile';

export async function generateMetadata({ params }: { params: { handle: string } }): Promise<Metadata> {
  return { title: `@${normalizeHandle(decodeURIComponent(params.handle))}` };
}

/**
 * Perfil de outra pessoa (o meu vive no "Eu"). R48: num coach verificado, também Sobre e Equipa (para quem as pode
 * ver) e, ao aluno ativo, «Enviar mensagem», «Aparecer na equipa» e «Terminar ligação». «…» no topo: remover,
 * bloquear, denunciar.
 */
export default async function ProfilePage({ params }: { params: { handle: string } }) {
  const { userId, locale } = await bodyPage();
  const handle = normalizeHandle(decodeURIComponent(params.handle));
  const [t, data] = await Promise.all([getTranslations('social'), getProfileByHandle(userId, handle)]);
  if (!data) notFound();
  if (data.profile.userId === userId) redirect('/corpo');
  const rel = relationship(userId, data.profile.userId, data.rows, data.iBlocked);
  const incoming = data.rows.find((r) => r.requesterId === data.profile.userId && r.status === 'PENDING');
  // Quem me bloqueou nem chega aqui (o perfil «não existe»); se fui eu a bloquear, não há Sobre nem Equipa.
  const coach = await getCoachPublic(userId, data.profile.userId, data.iBlocked);
  return (
    <>
      <BodyHeader title={data.profile.displayName} backHref="/feed" backLabel={t('feed')} historyBack actions={<ProfileMenu userId={data.profile.userId} rel={rel} />} />
      <div className="mg-body-shell__main">
        <ProfileOverview viewerId={userId} profile={data.profile} rel={rel} friendshipId={incoming?.id ?? null} friendsCount={data.friendsCount} locale={locale} coach={coach} />
      </div>
    </>
  );
}
