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
import { isEditing } from '@/lib/coach/edit-session';
import { displayName } from '@/lib/coach/notify';
import { CoachDraftBar } from '@/components/coach/CoachDraftBar';
import { ProgramGuide } from '@/components/body/ProgramGuide';
import { ProgramGuideForm } from '@/components/coach/ProgramGuideForm';
import { LibraryLevelSelect, SaveToLibrary } from '@/components/coach/LibraryTools';
import { programGuideSchema } from '@/lib/ai/program';
import { programVolume } from '@/lib/fitness/volume-program';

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
  const coachOwn = coachView && access.coachAuthor; // feito por este coach; senão é um programa do próprio aluno
  const [t, tc, program] = await Promise.all([
    getTranslations('fitness'),
    getTranslations('coach.programs'),
    getProgram(access.ownerId, access.id, { includeDraft: coachView }),
  ]);
  if (!program) notFound();
  // Programa do próprio aluno: o coach só edita no modo de edição («Editar» … «Concluir edição», com aviso ao aluno).
  const studentProgram = coachView && !coachOwn;
  const editing = studentProgram && isEditing(program.id);
  const readOnly = !access.canEdit || (studentProgram && !editing);
  const guide = program.guide ? programGuideSchema.safeParse(program.guide) : null;
  const guideData = guide?.success ? guide.data : null;
  // Séries semanais por músculo: só para o coach (a planear o do aluno ou na biblioteca), não para o aluno.
  const library = program.library;
  const volume = coachView || library ? await programVolume(program.id, coachView ? access.ownerId : null) : null;
  const author = access.prescribed && !coachView && program.authorId ? await displayName(program.authorId) : null;
  return (
    <>
      <BodyHeader
        title={program.name}
        backHref={coachView ? `/coach/students/${access.ownerId}` : library ? '/coach/programs' : '/programs'}
        backLabel={coachView ? tc('backToStudent') : library ? tc('backToLibrary') : t('nav.workouts')}
      />
      <div className="mg-body-shell__main">
        {coachOwn && <CoachDraftBar programId={program.id} studentId={access.ownerId} draft={program.coachDraft} />}
        {studentProgram && access.canEdit && <CoachDraftBar programId={program.id} studentId={access.ownerId} draft={false} byStudent editing={editing} />}
        {author && <p className="mg-coach-hint">{tc('byCoach', { name: author })}</p>}
        {program.description && <p className="mg-workout-row__meta">{program.description}</p>}
        {library && <LibraryLevelSelect programId={program.id} level={program.level} />}
        <ProgramGuide guide={guideData} volume={volume} byAi={coachOwn && !!guideData} collapsible={!coachView && !library} />
        {(coachView || library) && !readOnly && <ProgramGuideForm programId={program.id} initial={guideData} />}
        <NotesCard kind="program" targetId={program.id} initial={program.notes} byAi={program.notesByAi} readOnly={readOnly} />
        <WorkoutList programId={program.id} workouts={program.workouts} readOnly={readOnly} />
        {!readOnly && <WorkoutForm programId={program.id} />}
        {coachOwn && !readOnly && <SaveToLibrary programId={program.id} defaultLevel="BEGINNER" />}
        {!readOnly && <ProgramForm program={{ id: program.id, name: program.name, description: program.description, kind: program.kind }} canArchive={!coachView} />}
      </div>
    </>
  );
}
