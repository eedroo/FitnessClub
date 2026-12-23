import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { getMuscleData, getWeightData } from '@/lib/body/queries';
import { WellbeingConsentCard } from '@/components/account/WellbeingConsentCard';
import { BodyHeader } from '@/components/body/BodyHeader';
import { BodyWeightCard } from '@/components/body/BodyWeightCard';
import { MuscleMap } from '@/components/body/MuscleMap';
import { ensureProfile, friendIds } from '@/lib/social/server';
import { ProfileOverview } from '@/components/social/ProfileOverview';
import { CoachEntry } from '@/components/coach/CoachEntry';
import { ProgressCompare } from '@/components/body/ProgressCompare';
import { progressPhotos } from '@/lib/body/photos';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('body');
  return { title: t('title') };
}

/**
 * Tab Eu (R48): o meu perfil (moldura com o nível, @, amigos, bio, XP), «O meu coach» e os separadores Evolução (peso,
 * fotos de acompanhamento lado a lado e mapa muscular) · Conquistas (com a Força) · Publicações. `?a=<data>&b=<data>#evolucao` abre a comparação que o coach enviou.
 */
export default async function BodyRoute({ searchParams }: { searchParams: { tab?: string; a?: string; b?: string } }) {
  const { userId, locale } = await bodyPage();
  const [t, tn, profile, friends, user, muscles, tp] = await Promise.all([
    getTranslations('body'),
    getTranslations('fitness.nav'),
    ensureProfile(userId),
    friendIds(userId),
    db.user.findUnique({ where: { id: userId }, select: { wellbeingConsentAt: true } }),
    getMuscleData(userId, locale),
    getTranslations('body.photos'),
  ]);
  const consent = !!user?.wellbeingConsentAt;
  const [weight, photos] = consent ? await Promise.all([getWeightData(userId), progressPhotos(userId)]) : [null, null];
  return (
    <>
      <BodyHeader title={tn('body')} />
      <div className="mg-body-shell__main">
        <ProfileOverview
          viewerId={userId}
          profile={profile}
          rel="self"
          friendshipId={null}
          friendsCount={friends.size}
          locale={locale}
          initialTab={searchParams.tab}
          coachSlot={<CoachEntry userId={userId} />}
        >
        {/* Evolução (R48): peso (ou o cartão do consentimento), fotos de acompanhamento e mapa muscular. Privada. */}
        {weight ? <BodyWeightCard data={weight} /> : <WellbeingConsentCard consentedOn={null} />}
        {photos && (
          <section id="evolucao" className="mg-progress-section" aria-label={tp('gridLabel')}>
            <h2 className="mg-body-section-title">{t('photos.title')}</h2>
            <ProgressCompare photos={photos} mode="self" userId={userId} initial={[searchParams.a ?? '', searchParams.b ?? '']} />
          </section>
        )}
        <h2 className="mg-body-section-title">{t('map.title')}</h2>
        <MuscleMap recovery={muscles.recovery} recent={muscles.recent} />
        {muscles.unassigned.length > 0 && (
          <p className="mg-muscle-map__warn">
            {t('map.unassigned', { n: muscles.unassigned.length })}{' '}
            <Link href="/exercises?tab=mine">{t('map.unassignedLink')}</Link>
          </p>
        )}
        </ProfileOverview>
      </div>
    </>
  );
}
