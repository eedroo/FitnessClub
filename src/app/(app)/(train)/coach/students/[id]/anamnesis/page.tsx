import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { requireStudentAccess } from '@/lib/coach/server';
import { displayName } from '@/lib/coach/notify';
import { BodyHeader } from '@/components/body/BodyHeader';
import { AnamnesisView } from '@/components/coach/AnamnesisView';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.student');
  return { title: t('anamnesis') };
}

/** Ficha › Anamnese: perfil de treino e saúde do aluno, numa página só (só com vínculo ativo e consentimento). */
export default async function CoachStudentAnamnesisPage({ params }: { params: { id: string } }) {
  const { userId, locale } = await bodyPage();
  const studentId = params.id.slice(0, 40);
  await requireStudentAccess(userId, studentId);
  const [t, name, profile, health] = await Promise.all([
    getTranslations('coach.student'),
    displayName(studentId),
    db.trainingProfile.findUnique({ where: { userId: studentId } }),
    db.coachAnamnesis.findUnique({ where: { userId: studentId } }),
  ]);
  return (
    <>
      <BodyHeader title={t('anamnesis')} backHref={`/coach/students/${studentId}`} backLabel={name} />
      <div className="mg-body-shell__main">
        <p className="mg-coach-hint">{name}</p>
        <AnamnesisView studentId={studentId} profile={profile} health={health} locale={locale} />
      </div>
    </>
  );
}
