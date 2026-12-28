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
import { pendingSwapRequestsByItem, pendingSwapsByItem, swapAllowed } from '@/lib/coach/swaps';
import { Activity, ChevronDown } from 'lucide-react';
import { liveTraining } from '@/lib/coach/live-server';
import { displayName } from '@/lib/coach/notify';
import { db } from '@/lib/db';
import { programVolume } from '@/lib/fitness/volume-program';
import { MuscleVolume } from '@/components/body/MuscleVolume';
import Link from '@/components/ui/Link';
import { WorkoutMenu } from '@/components/programs/OpenMenus';
import { recentWorkoutSessions } from '@/lib/fitness/queries';
import { workoutActions, workoutMinutes, workoutSummary } from '@/lib/fitness/open-views';
import { todayInTz } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('fitness');
  return { title: t('title') };
}

/** Exercícios do treino com o alvo; adicionar, reordenar, editar; "Começar treino". */
export default async function WorkoutRoute({ params, searchParams = {} }: { params: { id: string }; searchParams?: { edit?: string; reorder?: string } }) {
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
  // R64: o coach (programa do aluno ou modelo) vê o mesmo desenho do atleta, sem «Começar treino», com as
  // ferramentas de sempre (alvos, adicionar, trocar, remover, reordenar, dica, porquê, notas, volume) e os pedidos de
  // troca do aluno na linha do exercício, com Aprovar/Recusar.
  const coachSide = coachView || library;
  const coachSwaps = coachView && access.coachAuthor ? await pendingSwapRequestsByItem(workout.items.map((i) => i.id), userId) : undefined;

  // ── R52: vista do atleta ─────────────────────────────────────────────────────────────────────────
  // Resumo (exercícios, séries, tempo = mediana das últimas três sessões), nota, exercícios com alvo, última vez, medalha
  // e nota, cada um com o seu «…»; «Adicionar exercícios» no fim (quem edita); «Começar treino» fixo em baixo.
  const base = `/workouts/${workout.id}`;
  const actions = workoutActions({ readOnly, items: workout.items.length });
  const reorder = actions.includes('reorder') && searchParams.reorder === '1';
  const edit = actions.includes('edit') && searchParams.edit === '1';
  const [to, recent, user, live] = await Promise.all([
    getTranslations('fitness.open'),
    recentWorkoutSessions(owner, workout.id),
    db.user.findUnique({ where: { id: owner }, select: { timezone: true } }),
    // R76: o aluno está a treinar este treino agora (enviado pelo coach, ou o do aluno em edição).
    coachView && (access.coachAuthor || editing) ? liveTraining(owner, [workout.id]) : Promise.resolve(null),
  ]);
  const [tv, liveName] = live ? await Promise.all([getTranslations('coach.programView'), displayName(owner)]) : [null, ''];
  const liveFirst = liveName.split(' ')[0] || liveName;
  const sum = workoutSummary(workout.items);
  const minutes = workoutMinutes(recent);
  return (
    <>
      <BodyHeader
        title={workout.name}
        backHref={`/programs/${workout.programId}`}
        backLabel={workout.programName}
        actions={reorder ? undefined : <WorkoutMenu workoutId={workout.id} programId={workout.programId} name={workout.name} actions={actions} base={base} />}
      />
      <div className="mg-body-shell__main">
        {studentProgram && access.canEdit && <CoachDraftBar programId={workout.programId} editing={editing} />}
        {live && tv && (
          <p className="mg-cprogram__live" role="status">
            <Activity size={16} aria-hidden="true" /> {tv('live', { name: liveFirst })}
          </p>
        )}
        {workout.items.length > 0 && <p className="mg-open__summary">{minutes != null ? to('summaryTime', { exercises: sum.exercises, sets: sum.sets, min: minutes }) : to('summary', { exercises: sum.exercises, sets: sum.sets })}</p>}
        {edit && <WorkoutForm programId={workout.programId} workout={{ id: workout.id, name: workout.name, notes: workout.notes }} startOpen closeHref={base} />}
        {!reorder && <NotesCard kind="workout" targetId={workout.id} initial={workout.notes} byAi={workout.notesByAi} readOnly={readOnly} />}
        {reorder && (
          <div className="mg-open__reorder-head">
            <h2 className="mg-open__reorder-title">{to('reorderExercises')}</h2>
            <Link href={base} className="mg-btn mg-btn--primary mg-open__done" scroll={false}>
              {to('done')}
            </Link>
          </div>
        )}
        {reorder && <p className="mg-open__hint">{to('reorderHint')}</p>}
        <WorkoutItems
          workoutId={workout.id}
          items={items}
          exercises={exercises}
          readOnly={readOnly}
          coachNote={coachSide}
          swaps={canSwap ? pendingSwaps : undefined}
          coachSwaps={coachSwaps}
          menu
          reorder={reorder}
          today={todayInTz(user?.timezone ?? 'UTC')}
          liveConfirm={live && tv ? { remove: tv('liveRemove', { name: liveFirst }), replace: tv('liveReplace', { name: liveFirst }) } : undefined}
        />
        {!reorder && volume && (
          <details className="mg-guide mg-guide--collapsible">
            <summary className="mg-guide__summary">
              <span>{t('guide.sections.volume')}</span>
              <ChevronDown className="mg-guide__chevron" size={18} aria-hidden="true" />
            </summary>
            <MuscleVolume volume={volume} tableOnly caption={t('volume.programCaption')} />
          </details>
        )}
        {!reorder && !coachSide && workout.items.length > 0 && (
          <div className="mg-body-cta">
            <StartSessionButton workoutId={workout.id} label={t('workouts.start')} />
          </div>
        )}
      </div>
    </>
  );
}
