import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { bodyPage } from '@/lib/fitness/page';
import { getWorkout, listExercises } from '@/lib/fitness/queries';
import { BodyHeader } from '@/components/body/BodyHeader';
import { NotesCard } from '@/components/body/NotesCard';
import { WorkoutForm } from '@/components/body/WorkoutForm';
import { WorkoutItems } from '@/components/body/WorkoutItems';
import { StartSessionButton } from '@/components/body/StartSessionButton';
import { getStrengthBests } from '@/lib/gamification/server';
import { strengthLevel } from '@/lib/gamification/strength';
import { workoutAccess } from '@/lib/coach/programs';
import { isEditing } from '@/lib/coach/edit-session';
import { CoachDraftBar } from '@/components/coach/CoachDraftBar';
import { pendingSwapsByItem, swapAllowed } from '@/lib/coach/swaps';
import { db } from '@/lib/db';
import { programVolume } from '@/lib/fitness/volume-program';
import { MuscleVolume } from '@/components/body/MuscleVolume';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('fitness');
  return { title: t('title') };
}

/** Exercícios do treino com o alvo; adicionar, reordenar, editar; "Começar treino". */
export default async function WorkoutRoute({ params }: { params: { id: string } }) {
  const { userId, locale } = await bodyPage();
  // Módulo Coach: o coach autor edita o treino do aluno; o aluno vê o prescrito só para ler e treinar.
  const access = await workoutAccess(userId, params.id.slice(0, 40));
  if (!access) notFound();
  const owner = access.ownerId;
  const coachView = !access.isOwner;
  // Aluno num programa do coach: pede trocas (o coach aprova); precisa da lista de exercícios para escolher.
  const canSwap = !coachView && !access.canEdit && access.prescribed ? await swapAllowed(userId, params.id.slice(0, 40)) : false;
  const [t, workout, exercises] = await Promise.all([
    getTranslations('fitness'),
    getWorkout(owner, params.id, locale, { includeDraft: coachView }),
    access.canEdit || canSwap ? listExercises(owner, locale) : Promise.resolve([]),
  ]);
  if (!workout) notFound();
  // Treino de um programa do próprio aluno: o coach só edita no modo de edição aberto no programa.
  const studentProgram = coachView && !access.coachAuthor;
  const editing = studentProgram && isEditing(workout.programId);
  const readOnly = !access.canEdit || (studentProgram && !editing);
  const pendingSwaps = canSwap ? await pendingSwapsByItem(workout.items.map((i) => i.id), userId) : {};
  // Medalha do nível de força ao lado de cada exercício com padrão.
  const strength = await getStrengthBests(owner, workout.items.map((i) => i.exercise.id));
  const items = workout.items.map((i) => {
    const best = strength.best[i.exercise.id];
    return { ...i, tier: best ? (strengthLevel(i.exercise.id, best, strength.bodyGrams)?.tier ?? null) : null };
  });
  // Séries semanais por músculo do programa todo (só a tabela): só para o coach, a rever o do aluno ou na biblioteca.
  const library = coachView ? false : !!(await db.fitnessProgram.findUnique({ where: { id: workout.programId }, select: { library: true } }))?.library;
  const volume = coachView || library ? await programVolume(workout.programId, coachView ? owner : null) : null;
  return (
    <>
      <BodyHeader title={workout.name} backHref={`/programs/${workout.programId}`} backLabel={workout.programName} />
      <div className="mg-body-shell__main">
        {studentProgram && access.canEdit && <CoachDraftBar programId={workout.programId} studentId={owner} draft={false} byStudent editing={editing} />}
        <NotesCard kind="workout" targetId={workout.id} initial={workout.notes} byAi={workout.notesByAi} readOnly={readOnly} />
        <WorkoutItems workoutId={workout.id} items={items} exercises={exercises} readOnly={readOnly} coachNote={coachView} swaps={canSwap ? pendingSwaps : undefined} />
        {volume && (
          <section className="mg-guide__card">
            <h2 className="mg-guide__title">{t('guide.sections.volume')}</h2>
            <MuscleVolume volume={volume} tableOnly caption={t('volume.programCaption')} />
          </section>
        )}
        {!readOnly && <WorkoutForm programId={workout.programId} workout={{ id: workout.id, name: workout.name, notes: workout.notes }} />}
        {!coachView && workout.items.length > 0 && (
          <div className="mg-body-cta">
            <StartSessionButton workoutId={workout.id} label={t('workouts.start')} />
          </div>
        )}
      </div>
    </>
  );
}
