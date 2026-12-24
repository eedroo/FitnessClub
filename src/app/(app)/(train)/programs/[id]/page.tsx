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
import Link from '@/components/ui/Link';
import { db } from '@/lib/db';
import { formatDayMonth, fromDbDate, todayInTz } from '@/lib/dates';
import { studentReviewDate } from '@/lib/coach/review';
import { Avatar } from '@/components/social/Avatar';
import { CurrentProgramCard } from '@/components/programs/CurrentProgramCard';
import { ProgramMenu } from '@/components/programs/OpenMenus';
import { getCurrentPlan } from '@/lib/fitness/today-server';
import { reviewDue } from '@/lib/coach/review';
import { upNext } from '@/lib/fitness/programs-home';
import { programActions } from '@/lib/fitness/open-views';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('fitness');
  return { title: t('title') };
}

/**
 * Treinos de um programa: editar, reordenar, arquivar. Com o Módulo Coach: o coach autor revê e edita aqui o rascunho
 * (e as atualizações) do aluno; o aluno vê o programa prescrito só para ler e treinar.
 */
export default async function ProgramRoute({ params, searchParams = {} }: { params: { id: string }; searchParams?: { edit?: string; reorder?: string } }) {
  const { userId, locale } = await bodyPage();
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
  // Vista do coach (aluno ou biblioteca): igual à de sempre (o redesenho do coach vem depois).
  if (coachView || library) {
    const author = access.prescribed && !coachView && program.authorId ? await displayName(program.authorId) : null;
    return (
    <>
      <BodyHeader
        title={program.name}
        backHref={coachView ? `/coach/students/${access.ownerId}` : library ? '/coach/programs' : '/programs'}
        backLabel={coachView ? tc('backToStudent') : library ? tc('backToLibrary') : t('nav.workouts')}
      />
      <div className="mg-body-shell__main">
        {coachOwn && (
          <CoachDraftBar
            programId={program.id}
            studentId={access.ownerId}
            draft={program.coachDraft}
            review={{
              label: program.reviewAt ? (await getTranslations('coach.programReview'))('at', { date: formatDayMonth(program.reviewAt, locale) }) : null,
              // R56: prazo vencido — enviar a atualização pede o prazo novo.
              due: !!program.reviewAt && reviewDue(program.reviewAt, todayInTz((await db.user.findUnique({ where: { id: access.ownerId }, select: { timezone: true } }))?.timezone ?? 'UTC')),
            }}
          />
        )}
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

  // ── R52: vista do atleta ─────────────────────────────────────────────────────────────────────────
  // Autor (só nos prescritos), descrição, treinos pela ordem da rotação com a última vez e «A seguir» (se for o programa
  // atual, o mesmo do Hoje), guia fechado e notas. «…»: editar, reordenar, arquivar; num programa do coach, nada.
  const base = `/programs/${program.id}`;
  const actions = programActions({ readOnly, workouts: program.workouts.length });
  const reorder = actions.includes('reorder') && searchParams.reorder === '1';
  const edit = actions.includes('edit') && searchParams.edit === '1';
  const [th, to, tw, current, lastByWorkout, coach] = await Promise.all([
    getTranslations('fitness.programsHome'),
    getTranslations('fitness.open'),
    getTranslations('fitness.workouts'),
    getCurrentPlan(userId),
    program.workouts.length
      ? db.fitnessSession.groupBy({ by: ['workoutId'], where: { userId, endedAt: { not: null }, workoutId: { in: program.workouts.map((w) => w.id) } }, _max: { date: true } })
      : Promise.resolve([]),
    access.prescribed && program.authorId && program.authorId !== userId
      ? db.user.findUnique({ where: { id: program.authorId }, select: { name: true, socialProfile: { select: { displayName: true, avatarUrl: true } } } })
      : Promise.resolve(null),
  ]);
  const lastMap = new Map(lastByWorkout.map((r) => [r.workoutId, r._max.date ? fromDbDate(r._max.date) : null]));
  const coachName = coach ? coach.socialProfile?.displayName || coach.name || '—' : null;
  const isCurrent = current.program?.id === program.id;
  return (
    <>
      <BodyHeader title={program.name} backHref="/programs" backLabel={t('nav.workouts')} actions={reorder ? undefined : <ProgramMenu programId={program.id} name={program.name} actions={actions} base={base} />} />
      <div className="mg-body-shell__main">
        {edit && <ProgramForm program={{ id: program.id, name: program.name, description: program.description, kind: program.kind }} startOpen closeHref={base} />}
        {coachName && (
          <p className="mg-current-program__coach mg-open__coach">
            <Avatar name={coachName} url={coach?.socialProfile?.avatarUrl ?? null} size={24} />
            {th('byCoach', { name: coachName })}
          </p>
        )}
        {/* R54: só enquanto a data não passou (um prazo passado nunca aparece ao aluno como atrasado). */}
        {access.prescribed && studentReviewDate(program.reviewAt, current.today) && (
          <p className="mg-open__review">{t('open.reviewOn', { date: formatDayMonth(program.reviewAt!, locale) })}</p>
        )}
        {program.description && <p className="mg-open__desc">{program.description}</p>}
        {reorder ? (
          <section className="mg-open__reorder" aria-labelledby="reorder-title">
            <div className="mg-open__reorder-head">
              <h2 id="reorder-title" className="mg-open__reorder-title">
                {to('reorderWorkouts')}
              </h2>
              <Link href={base} className="mg-btn mg-btn--primary mg-open__done" scroll={false}>
                {to('done')}
              </Link>
            </div>
            <p className="mg-open__hint">{to('reorderHint')}</p>
            <WorkoutList programId={program.id} workouts={program.workouts} />
          </section>
        ) : program.workouts.length ? (
          <CurrentProgramCard
            program={{ id: program.id, name: program.name, coach: null, workouts: program.workouts.map((w) => ({ id: w.id, name: w.name, notes: w.notes, last: lastMap.get(w.id) ?? null })) }}
            upNextId={isCurrent ? upNext(current.plan) : null}
            today={current.today}
            locale={locale}
            showHead={false}
            heading={{ title: to('workoutsTitle'), hint: to('rotationHint') }}
          />
        ) : (
          <p className="mg-body-empty">{tw('empty')}</p>
        )}
        {!reorder && (
          <>
            <ProgramGuide guide={guideData} volume={null} byAi={false} collapsible />
            <NotesCard kind="program" targetId={program.id} initial={program.notes} byAi={program.notesByAi} readOnly={readOnly} />
            {!readOnly && <WorkoutForm programId={program.id} />}
          </>
        )}
      </div>
    </>
  );
}
