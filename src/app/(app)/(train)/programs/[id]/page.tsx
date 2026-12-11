import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { bodyPage } from '@/lib/fitness/page';
import { getProgram } from '@/lib/fitness/queries';
import { BodyHeader } from '@/components/body/BodyHeader';
import { ProgramForm } from '@/components/body/ProgramForm';
import { WorkoutForm } from '@/components/body/WorkoutForm';
import { WorkoutList } from '@/components/body/WorkoutList';
import { NotesCard } from '@/components/body/NotesCard';
import { programAccess } from '@/lib/coach/programs';
import { displayName } from '@/lib/coach/notify';
import { CoachDraftBar } from '@/components/coach/CoachDraftBar';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('fitness');
  return { title: t('title') };
}

/**
 * Treinos de um programa: editar, reordenar, arquivar. Com o Módulo Coach: o coach autor revê e edita aqui o rascunho
 * (e as atualizações) do aluno; o aluno vê o programa prescrito só para ler e treinar.
 */
export default async function ProgramRoute({ params }: { params: { id: string } }) {
  const { userId } = await bodyPage();
  const access = await programAccess(userId, params.id.slice(0, 40));
  if (!access) notFound();
  const coachView = !access.isOwner; // só chega aqui com vínculo ativo (programAccess)
  const [t, tc, program] = await Promise.all([
    getTranslations('fitness'),
    getTranslations('coach.programs'),
    getProgram(access.ownerId, access.id, { includeDraft: coachView }),
  ]);
  if (!program) notFound();
  const readOnly = !access.canEdit;
  const author = access.prescribed && !coachView && program.authorId ? await displayName(program.authorId) : null;
  return (
    <>
      <BodyHeader
        title={program.name}
        backHref={coachView ? `/coach/students/${access.ownerId}` : '/'}
        backLabel={coachView ? tc('backToStudent') : t('nav.workouts')}
      />
      <div className="mg-body-shell__main">
        {coachView && <CoachDraftBar programId={program.id} studentId={access.ownerId} draft={program.coachDraft} />}
        {author && <p className="mg-coach-hint">{tc('byCoach', { name: author })}</p>}
        {program.description && <p className="mg-workout-row__meta">{program.description}</p>}
        <NotesCard kind="program" targetId={program.id} initial={program.notes} byAi={program.notesByAi} readOnly={readOnly} />
        <WorkoutList programId={program.id} workouts={program.workouts} readOnly={readOnly} />
        {!readOnly && <WorkoutForm programId={program.id} />}
        {!readOnly && <ProgramForm program={{ id: program.id, name: program.name, description: program.description, kind: program.kind }} canArchive={!coachView} />}
      </div>
    </>
  );
}
