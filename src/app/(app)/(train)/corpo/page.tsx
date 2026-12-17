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
 * Tab Eu: o meu perfil (@, nível, emblemas, níveis de força, publicações), o corpo (peso e mapa muscular) e a evolução
 * (fotos de acompanhamento lado a lado). `?tab=photos&a=<data>&b=<data>` abre a comparação que o coach enviou.
 */
export default async function BodyRoute({ searchParams }: { searchParams: { tab?: string; a?: string; b?: string } }) {
  const { userId, locale } = await bodyPage();
  const [t, tn, profile, friends, user, muscles] = await Promise.all([
    getTranslations('body'),
    getTranslations('fitness.nav'),
    ensureProfile(userId),
    friendIds(userId),
    db.user.findUnique({ where: { id: userId }, select: { wellbeingConsentAt: true } }),
    getMuscleData(userId, locale),
  ]);
  const consent = !!user?.wellbeingConsentAt;
  const [weight, photos] = consent ? await Promise.all([getWeightData(userId), progressPhotos(userId)]) : [null, null];
  return (
    <>
      <BodyHeader title={tn('body')} />
      <div className="mg-body-shell__main">
        <CoachEntry userId={userId} />
        <ProfileOverview
          viewerId={userId}
          profile={profile}
          rel="self"
          friendshipId={null}
          friendsCount={friends.size}
          locale={locale}
          initialTab={searchParams.tab}
          photos={photos ? <ProgressCompare photos={photos} mode="self" userId={userId} initial={[searchParams.a ?? '', searchParams.b ?? '']} /> : undefined}
        >
        {weight ? <BodyWeightCard data={weight} /> : <WellbeingConsentCard consentedOn={null} />}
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
