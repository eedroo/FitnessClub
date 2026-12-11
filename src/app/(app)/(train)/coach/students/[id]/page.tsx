import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { requireStudentAccess } from '@/lib/coach/server';
import { displayName } from '@/lib/coach/notify';
import { BodyHeader } from '@/components/body/BodyHeader';
import { AnamnesisView } from '@/components/coach/AnamnesisView';
import { CoachPrograms } from '@/components/coach/CoachPrograms';
import { PlannedDays } from '@/components/coach/PlannedDays';
import { FITNESS_TEMPLATES } from '@/lib/fitness/templates';
import { coachAiAvailable } from '@/lib/coach/ai';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.student');
  return { title: t('title') };
}

/** Ficha do aluno (só com vínculo ativo e consentimento). */
export default async function CoachStudentPage({ params }: { params: { id: string } }) {
  const { userId, locale } = await bodyPage();
  const studentId = params.id.slice(0, 40);
  const link = await requireStudentAccess(userId, studentId);
  const [t, tf, name, profile, health, programs, aiPending] = await Promise.all([
    getTranslations('coach.student'),
    getTranslations('fitness'),
    displayName(studentId),
    db.trainingProfile.findUnique({ where: { userId: studentId } }),
    db.coachAnamnesis.findUnique({ where: { userId: studentId } }),
    // Programas feitos por este coach neste vínculo (rascunhos e enviados).
    db.fitnessProgram.findMany({
      where: { userId: studentId, coachLinkId: link.id, archivedAt: null },
      orderBy: [{ coachDraft: 'desc' }, { order: 'asc' }],
      select: { id: true, name: true, coachDraft: true, _count: { select: { workouts: { where: { archivedAt: null } } } } },
    }),
    db.aiRequest.count({ where: { coachId: userId, kind: 'COACH_PROGRAM', status: 'PENDING', facts: { path: ['linkId'], equals: link.id } } }),
  ]);
  return (
    <>
      <BodyHeader title={name} backHref="/coach" backLabel={t('back')} />
      <div className="mg-body-shell__main">
        <h2 className="mg-body-section-title">{t('anamnesis')}</h2>
        <AnamnesisView studentId={studentId} profile={profile} health={health} locale={locale} />
        <h2 className="mg-body-section-title">{t('programs')}</h2>
        <CoachPrograms
          studentId={studentId}
          programs={programs.map((p) => ({ id: p.id, name: p.name, draft: p.coachDraft, workouts: p._count.workouts }))}
          templates={FITNESS_TEMPLATES.map((tpl) => ({ id: tpl.id, name: tf(`templates.${tpl.id}.name`) }))}
          aiPending={aiPending > 0}
          aiAvailable={coachAiAvailable()}
        />
        <h2 className="mg-body-section-title">{t('plannedDays')}</h2>
        <PlannedDays studentId={studentId} initial={link.plannedDays} />
      </div>
    </>
  );
}
