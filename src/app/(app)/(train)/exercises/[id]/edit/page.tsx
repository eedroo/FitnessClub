import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { BodyHeader } from '@/components/body/BodyHeader';
import { CustomExerciseForm, ExerciseEditMenu } from '@/components/body/CustomExerciseForm';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('fitness.custom');
  return { title: t('edit') };
}

/** R72 — Editar um exercício próprio: a mesma página de criar, com «Arquivar» no «…». */
export default async function EditExerciseRoute({ params }: { params: { id: string } }) {
  const { userId } = await bodyPage();
  const id = decodeURIComponent(params.id).slice(0, 191);
  const [t, row] = await Promise.all([
    getTranslations('fitness'),
    db.exercise.findFirst({ where: { id, ownerId: userId, archivedAt: null }, select: { id: true, names: true, measure: true, primaryMuscles: true, equipment: true } }),
  ]);
  if (!row) notFound();
  const names = row.names as Record<string, string>;
  const ex = { id: row.id, name: names.en ?? Object.values(names)[0] ?? '', measure: row.measure, primaryMuscles: row.primaryMuscles, equipment: row.equipment };
  const href = `/exercises/${encodeURIComponent(ex.id)}`;
  return (
    <>
      <BodyHeader title={t('custom.edit')} backHref={href} backLabel={ex.name} actions={<ExerciseEditMenu id={ex.id} name={ex.name} />} />
      <div className="mg-body-shell__main">
        <CustomExerciseForm exercise={ex} />
      </div>
    </>
  );
}
