import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { bodyPage } from '@/lib/fitness/page';
import { BodyHeader } from '@/components/body/BodyHeader';
import { CoachCodeForm } from '@/components/coach/CoachCodeForm';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.join');
  return { title: t('title') };
}

/** Entrar com o código do coach. */
export default async function CoachCodePage() {
  await bodyPage();
  const [t, tn] = await Promise.all([getTranslations('coach.join'), getTranslations('fitness.nav')]);
  return (
    <>
      <BodyHeader title={t('title')} backHref="/corpo" backLabel={tn('body')} />
      <div className="mg-body-shell__main">
        <CoachCodeForm />
      </div>
    </>
  );
}
