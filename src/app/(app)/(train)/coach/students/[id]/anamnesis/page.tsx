import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { requireStudentAccess } from '@/lib/coach/server';
import { displayName } from '@/lib/coach/notify';
import { BodyHeader } from '@/components/body/BodyHeader';
import { AnamnesisView } from '@/components/coach/AnamnesisView';
import { AnamnesisBodySummary } from '@/components/coach/AnamnesisBodySummary';
import { anamnesisBodyView } from '@/lib/coach/anamnesis-body-server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.student');
  return { title: t('anamnesis') };
}

/** Ficha › Anamnese: perfil de treino e saúde do aluno, numa página só (só com vínculo ativo e consentimento). */
export default async function CoachStudentAnamnesisPage({ params }: { params: { id: string } }) {
  const { userId, locale } = await bodyPage();
  const studentId = params.id.slice(0, 40);
  const link = await requireStudentAccess(userId, studentId);
  // R56: abrir a anamnese tira «anamnese com atenção» do Por tratar (até ela voltar a mudar).
  await db.coachLink.update({ where: { id: link.id }, data: { anamnesisSeenAt: new Date() } });
  const [t, name, profile, health, body] = await Promise.all([
    getTranslations('coach.student'),
    displayName(studentId),
    db.trainingProfile.findUnique({ where: { userId: studentId } }),
    db.coachAnamnesis.findUnique({ where: { userId: studentId } }),
    anamnesisBodyView(studentId),
  ]);
  return (
    <>
      <BodyHeader title={t('anamnesis')} backHref={`/coach/students/${studentId}`} backLabel={name} />
      <div className="mg-body-shell__main">
        <p className="mg-coach-hint">{name}</p>
        <AnamnesisBodySummary body={body} name={name} locale={locale} />
        <AnamnesisView studentId={studentId} profile={profile} health={health} locale={locale} />
      </div>
    </>
  );
}
