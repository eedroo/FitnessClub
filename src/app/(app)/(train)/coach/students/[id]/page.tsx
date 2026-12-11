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
  return { title: t('title') };
}

/** Ficha do aluno (só com vínculo ativo e consentimento). */
export default async function CoachStudentPage({ params }: { params: { id: string } }) {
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
      <BodyHeader title={name} backHref="/coach" backLabel={t('back')} />
      <div className="mg-body-shell__main">
        <h2 className="mg-body-section-title">{t('anamnesis')}</h2>
        <AnamnesisView studentId={studentId} profile={profile} health={health} locale={locale} />
      </div>
    </>
  );
}
