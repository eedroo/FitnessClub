import type { Metadata } from 'next';
import { liveTraining } from '@/lib/coach/live-server';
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
import { CoachDraftBar } from '@/components/coach/CoachDraftBar';
import { ProgramGuide } from '@/components/body/ProgramGuide';
import { ProgramGuideForm } from '@/components/coach/ProgramGuideForm';
import { LibraryLevelSelect } from '@/components/coach/LibraryTools';
import { programGuideSchema } from '@/lib/ai/program';
import { programVolume } from '@/lib/fitness/volume-program';
import Link from '@/components/ui/Link';
import { db } from '@/lib/db';
import { addDays, formatDayMonth, fromDbDate, todayInTz } from '@/lib/dates';
import { studentReviewDate } from '@/lib/coach/review';
import { Avatar } from '@/components/social/Avatar';
import { CurrentProgramCard } from '@/components/programs/CurrentProgramCard';
import { ProgramMenu } from '@/components/programs/OpenMenus';
import { getCurrentPlan } from '@/lib/fitness/today-server';
import { REVIEW_WEEKS, reviewDate, reviewDue } from '@/lib/coach/review';
import { canSendProgram, coachProgramActions, coachProgramState, sendAsksDeadline } from '@/lib/coach/program-view';
import { canUseTemplate } from '@/lib/coach/programs-home';
import { coachAiAvailable, coachAiQuota } from '@/lib/coach/ai';
import { coachStudents } from '@/lib/coach/area';
import { doneVolume } from '@/lib/fitness/volume-done';
import { MuscleVolume } from '@/components/body/MuscleVolume';
import { CoachProgramMenu } from '@/components/coach/CoachProgramMenu';
import { SendProgramSheet } from '@/components/coach/SendProgramSheet';
import { UseModelSheet } from '@/components/coach/UseModelSheet';
import { Activity, ChevronDown, ChevronRight } from 'lucide-react';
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
  // ── R64: vista do coach (programa do aluno ou modelo) com o desenho da R52 ──────────────────────────
  if (coachView || library) {
    const state = coachProgramState({ library, coachAuthor: coachOwn, draft: program.coachDraft });
    const base = `/programs/${program.id}`;
    const [tv, tw, to, student, cfgAi, items, students, live] = await Promise.all([
      getTranslations('coach.programView'),
      getTranslations('fitness.workouts'),
      getTranslations('fitness.open'),
      coachView ? db.user.findUnique({ where: { id: access.ownerId }, select: { name: true, timezone: true, socialProfile: { select: { displayName: true, avatarUrl: true } } } }) : Promise.resolve(null),
      state === 'draft' ? coachAiQuota(userId) : Promise.resolve(null),
      program.workouts.length ? db.workoutItem.findMany({ where: { workoutId: { in: program.workouts.map((w) => w.id) } }, select: { workoutId: true, targetSets: true } }) : Promise.resolve([]),
      library ? coachStudents(userId) : Promise.resolve([]),
      // R76: o aluno a treinar agora (programa enviado pelo coach, ou o do aluno em edição).
      coachView && (coachOwn || editing) ? liveTraining(access.ownerId, program.workouts.map((w) => w.id)) : Promise.resolve(null),
    ]);
    const studentName = student ? student.socialProfile?.displayName || student.name || '—' : '';
    const first = studentName.split(' ')[0] || studentName;
    const studentToday = todayInTz(student?.timezone ?? 'UTC');
    const due = state === 'sent' && reviewDue(program.reviewAt, studentToday);
    const actions = coachProgramActions({ state, workouts: program.workouts.length, editing, ai: coachAiAvailable() });
    const reorder = actions.includes('reorder') && searchParams.reorder === '1';
    const edit = actions.includes('edit') && searchParams.edit === '1';
    const perWorkout = new Map<string, { exercises: number; sets: number }>();
    for (const it of items) {
      const c = perWorkout.get(it.workoutId) ?? { exercises: 0, sets: 0 };
      perWorkout.set(it.workoutId, { exercises: c.exercises + 1, sets: c.sets + (it.targetSets ?? 1) });
    }
    const withItems = program.workouts.filter((w) => (perWorkout.get(w.id)?.exercises ?? 0) > 0).length;
    const dates = REVIEW_WEEKS.map((w) => ({ weeks: w, label: formatDayMonth(reviewDate(studentToday, w)!, locale) }));
    const sentDay = program.sentAt ? formatDayMonth(todayInTz(student?.timezone ?? 'UTC', program.sentAt), locale) : null;
    const reviewLabel = program.reviewAt ? formatDayMonth(program.reviewAt, locale) : null;
    const done = coachView && volume ? await doneVolume(access.ownerId, addDays(studentToday, -6), studentToday) : null;
    const totalSets = volume ? Math.round(Object.values(volume.sets).reduce((n, v) => n + v, 0)) : 0;
    const status =
      state === 'draft'
        ? { strong: tv('draft'), rest: tv('draftHint', { name: first }) }
        : state === 'sent'
          ? {
              strong: sentDay ? tv('sentOn', { date: sentDay }) : tv('sent'),
              rest: !program.reviewAt ? tv('noReview') : program.reviewAt === studentToday ? tv('reviewToday') : due ? tv('reviewLate', { date: reviewLabel! }) : tv('reviewOn', { date: reviewLabel! }),
            }
          : null;
    return (
      <>
        <BodyHeader
          title={program.name}
          backHref={coachView ? `/coach/students/${access.ownerId}` : '/coach/programs?view=library'}
          backLabel={coachView ? tc('backToStudent') : tc('backToLibrary')}
          actions={
            reorder ? undefined : (
              <CoachProgramMenu
                programId={program.id}
                studentId={coachView ? access.ownerId : null}
                name={program.name}
                actions={actions}
                base={base}
                aiBlocked={cfgAi && !cfgAi.allowed ? tv('aiNoQuota', { limit: cfgAi.limit }) : null}
                dates={dates}
              />
            )
          }
        />
        <div className="mg-body-shell__main">
          {coachView && (
            <p className="mg-cprogram__for">
              <Avatar name={studentName} url={student?.socialProfile?.avatarUrl ?? null} size={24} />
              {tv(state === 'student' ? 'ofStudent' : 'forStudent', { name: studentName })}
            </p>
          )}
          {status && (
            <p className={due ? 'mg-cprogram__status mg-cprogram__status--due' : 'mg-cprogram__status'}>
              <strong>{status.strong}</strong> {status.rest}
            </p>
          )}
          {state === 'sent' && <p className="mg-cprogram__hint">{tc('sentHint')}</p>}
          {live && (
            <p className="mg-cprogram__live" role="status">
              <Activity size={16} aria-hidden="true" /> {tv('live', { name: first })}
            </p>
          )}
          {studentProgram && access.canEdit && <CoachDraftBar programId={program.id} editing={editing} />}
          {library && <LibraryLevelSelect programId={program.id} level={program.level} />}
          {edit && <ProgramForm program={{ id: program.id, name: program.name, description: program.description, kind: program.kind }} startOpen closeHref={base} canArchive={false} />}
          {program.description && !edit && <p className="mg-open__desc">{program.description}</p>}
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
          ) : (
            <section className="mg-todo-group" aria-labelledby="workouts-title">
              <div className="mg-cprog__head">
                <h2 id="workouts-title" className="mg-todo-group__title">
                  {to('workoutsTitle')}
                </h2>
                {program.workouts.length > 1 && <span className="mg-coach-hint">{tv('rotation')}</span>}
              </div>
              {program.workouts.length ? (
                <ol className="mg-cprog__list mg-cprogram__workouts">
                  {program.workouts.map((w, i) => {
                    const c = perWorkout.get(w.id) ?? { exercises: 0, sets: 0 };
                    return (
                      <li key={w.id}>
                        <Link href={`/workouts/${w.id}`} className="mg-cprog__row mg-cprog__link">
                          <span className="mg-cprogram__n">{i + 1}</span>
                          <span className="mg-cprog__text">
                            <span className="mg-cprog__name">{w.name}</span>
                            <span className="mg-cprog__meta">{c.exercises ? tv('workoutMeta', { exercises: c.exercises, sets: c.sets }) : tv('workoutEmpty')}</span>
                          </span>
                          <ChevronRight size={18} aria-hidden="true" className="mg-cprog__chevron" />
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="mg-coach-hint">{tw('empty')}</p>
              )}
              {!readOnly && <WorkoutForm programId={program.id} />}
            </section>
          )}
          {!reorder && (
            <>
              {volume && (
                <details className="mg-guide mg-guide--collapsible">
                  <summary className="mg-guide__summary">
                    <span>{tv('volume')}</span>
                    <span className="mg-guide__summary-meta">{tv('volumeMeta', { n: totalSets })}</span>
                    <ChevronDown className="mg-guide__chevron" size={18} aria-hidden="true" />
                  </summary>
                  <MuscleVolume volume={volume} done={done?.sets} caption={done ? tv('volumeCaption') : undefined} />
                </details>
              )}
              <ProgramGuide guide={guideData} volume={null} byAi={false} collapsible />
              {!readOnly && <ProgramGuideForm programId={program.id} initial={guideData} />}
              <details className="mg-guide mg-guide--collapsible">
                <summary className="mg-guide__summary">
                  <span>{tv('notes')}</span>
                  <span className="mg-guide__summary-meta">{program.notes ? tv('hasNote') : tv('noNote')}</span>
                  <ChevronDown className="mg-guide__chevron" size={18} aria-hidden="true" />
                </summary>
                <NotesCard kind="program" targetId={program.id} initial={program.notes} byAi={program.notesByAi} readOnly={readOnly} />
              </details>
            </>
          )}
          {!reorder && !edit && (state === 'draft' || state === 'sent') && (
            <SendProgramSheet
              programId={program.id}
              draft={state === 'draft'}
              asksDeadline={sendAsksDeadline({ draft: state === 'draft', due })}
              name={first}
              dates={dates}
              currentLabel={reviewLabel ? tv('reviewOn', { date: reviewLabel }) : null}
              disabledReason={canSendProgram(withItems) ? null : tv('cantSend')}
            />
          )}
          {!reorder && !edit && library && (
            <UseModelSheet
              programId={program.id}
              name={program.name}
              students={students.map((r) => ({ id: r.studentId, name: r.name, avatarUrl: r.avatarUrl }))}
              disabledReason={canUseTemplate({ workouts: program.workouts.length, exercises: items.length }) ? null : tv('cantUse')}
            />
          )}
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
