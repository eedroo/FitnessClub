import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { bodyPage } from '@/lib/fitness/page';
import { BodyHeader } from '@/components/body/BodyHeader';
import { CustomExerciseForm } from '@/components/body/CustomExerciseForm';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('fitness.custom');
  return { title: t('newTitle') };
}

/** R72 — Criar exercício (página inteira; o «+» da biblioteca). */
export default async function NewExerciseRoute() {
  await bodyPage();
  const t = await getTranslations('fitness');
  return (
    <>
      <BodyHeader title={t('custom.newTitle')} backHref="/exercises?tab=mine" backLabel={t('exercises.title')} />
      <div className="mg-body-shell__main">
        <CustomExerciseForm />
      </div>
    </>
  );
}
