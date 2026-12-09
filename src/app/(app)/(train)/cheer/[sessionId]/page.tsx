import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { bodyPage } from '@/lib/fitness/page';
import { cheerTarget } from '@/lib/social/cheers';
import { BodyHeader } from '@/components/body/BodyHeader';
import { CheerSend } from '@/components/social/CheerSend';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('social.cheer');
  return { title: t('kicker') };
}

/** Aberta pelo aviso «Fulana treinou»: dá os parabéns ao treino (confetes; +5 XP ao amigo). */
export default async function CheerPage({ params }: { params: { sessionId: string } }) {
  const { userId } = await bodyPage();
  const [t, target] = await Promise.all([getTranslations('social'), cheerTarget(userId, params.sessionId)]);
  return (
    <>
      <BodyHeader title={t('cheer.kicker')} backHref="/feed" backLabel={t('feed')} />
      <div className="mg-body-shell__main">
        {target ? (
          <CheerSend sessionId={target.sessionId} friend={target.friend} already={target.already} trainedToday={target.trainedToday} xp={target.xp} />
        ) : (
          <>
            <p className="mg-day-metrics__note">{t('cheer.unavailable')}</p>
            <Link href="/feed" className="mg-btn mg-btn--primary">
              {t('feed')}
            </Link>
          </>
        )}
      </div>
    </>
  );
}
