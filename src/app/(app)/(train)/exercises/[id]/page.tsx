import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { getExerciseDetail, getExerciseHistory, getExerciseNote } from '@/lib/fitness/queries';
import { GlassCard } from '@/components/ui/GlassCard';
import { BodyHeader } from '@/components/body/BodyHeader';
import { NotesCard } from '@/components/body/NotesCard';
import { AddToWorkout } from '@/components/body/AddToWorkout';
import { CustomExerciseForm } from '@/components/body/CustomExerciseForm';
import { ExerciseDetail, ExerciseHistory, ExerciseHowTo } from '@/components/body/ExerciseDetail';
import { getExerciseProgress } from '@/lib/body/queries';
import { ExerciseTabs } from '@/components/body/ExerciseTabs';
import { CompareBlock } from '@/components/body/CompareBlock';
import { ExerciseProgressChart } from '@/components/body/ExerciseProgressChart';
import { chartWindow } from '@/lib/entitlements/server';
import { compareDates, todayInTz } from '@/lib/dates';
import { ExerciseRecords } from '@/components/body/ExerciseRecords';
import { getStrengthBests } from '@/lib/gamification/server';
import { strengthLevel } from '@/lib/gamification/strength';
import { StrengthProgress } from '@/components/gamification/StrengthProgress';
import { ExerciseStrength } from '@/components/gamification/ExerciseStrength';
import { MoveHistory } from '@/components/body/MoveHistory';
import { DoubleLoadHistory } from '@/components/body/DoubleLoadHistory';
import { loadDoubled } from '@/lib/fitness/load-fix';
import { listExercises } from '@/lib/fitness/queries';
import { getCoachContext } from '@/lib/coach/server';
import Link from '@/components/ui/Link';
import { timeUnit } from '@/lib/fitness/duration';
import { freeWeightLoad } from '@/lib/fitness/load';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('fitness.exercises');
  return { title: t('title') };
}

/** Um exercício: histórico agrupado por data, como se faz e "Adicionar a um treino". */
export default async function ExerciseRoute({ params }: { params: { id: string } }) {
  const { userId, locale } = await bodyPage();
  const id = decodeURIComponent(params.id).slice(0, 191);
  const [t, detail, history, user, workouts, progress, note, strength, coach] = await Promise.all([
    getTranslations('fitness'),
    getExerciseDetail(userId, id, locale),
    getExerciseHistory(userId, id),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
    db.fitnessWorkout.findMany({
      where: { userId, archivedAt: null, program: { archivedAt: null, coachDraft: false, ownerCanEdit: true } },
      orderBy: [{ program: { order: 'asc' } }, { order: 'asc' }],
      select: { id: true, name: true, program: { select: { name: true } } },
    }),
    getExerciseProgress(userId, id),
    getExerciseNote(userId, id),
    getStrengthBests(userId, [id]),
    getCoachContext(userId),
  ]);
  const hasHistory = history.length > 0;
  const win = await chartWindow(userId, todayInTz(user?.timezone ?? 'UTC'));
  const chartSessions = win.from ? progress.sessions.filter((s) => compareDates(s.date, win.from!) >= 0) : progress.sessions;
  const sameMeasure = hasHistory && detail ? (await listExercises(userId, locale)).filter((e) => e.measure === detail.view.measure) : [];
  const best = strength.best[id];
  const strengthLvl = best ? strengthLevel(id, best, strength.bodyGrams) : null;
  if (!detail) notFound();
  const { view } = detail;
  return (
    <>
      {/* Voltar regressa a onde se veio (sessão, treino, mapa, biblioteca); só sem histórico vai à biblioteca. */}
      <BodyHeader title={view.name} backHref="/exercises" historyBack />
      <div className="mg-body-shell__main">
        <ExerciseStrength level={strengthLvl} />
        <ExerciseDetail exercise={view} level={detail.level}>
          {strengthLvl && (
            <StrengthProgress level={strengthLvl} e1rmGrams={best?.e1rmGrams ?? null} bodyGrams={strength.bodyGrams} load={freeWeightLoad(view)} />
          )}
          {/* Sem nota, adiciona-se aqui (em "Detalhes e ações"); com nota, ela aparece por baixo. */}
          {!note && <NotesCard kind="exercise" targetId={view.id} initial={null} />}
          {coach.studentLink && (
            <Link href={`/tickets/new?exercise=${encodeURIComponent(view.id)}`} className="mg-btn mg-btn--subtle">
              {t('session.askCoach')}
            </Link>
          )}
          {!detail.archived && <AddToWorkout exerciseId={view.id} workouts={workouts.map((w) => ({ id: w.id, label: `${w.program.name} · ${w.name}` }))} />}
          {hasHistory && freeWeightLoad(view) === 'pair' && <DoubleLoadHistory exerciseId={view.id} done={await loadDoubled(userId, view.id)} />}
          {hasHistory && <MoveHistory exerciseId={view.id} name={view.name} exercises={sameMeasure} />}
          {view.source === 'CUSTOM' && !detail.archived && (
            <CustomExerciseForm exercise={{ id: view.id, name: view.name, measure: view.measure, primaryMuscles: view.primaryMuscles, equipment: view.equipment }} />
          )}
        </ExerciseDetail>
        {note && <NotesCard kind="exercise" targetId={view.id} initial={note.text} byAi={note.byAi} />}
        {/* Séries (histórico + comparação com a anterior) · Evolução · Recordes */}
        <ExerciseTabs
          sets={
            <>
              {progress.comparison && <CompareBlock comparison={progress.comparison} />}
              <GlassCard title={t('history.title')}>
                <ExerciseHistory groups={history} timezone={user?.timezone ?? 'UTC'} unit={timeUnit(view)} />
              </GlassCard>
            </>
          }
          progress={
            <ExerciseProgressChart
              limitMonths={win.months}
              sessions={chartSessions.map((s) => ({ date: s.date, bestWeightGrams: s.bestWeightGrams, e1rmGrams: s.summary.bestE1rmGrams, volumeGrams: s.summary.volumeGrams }))}
            />
          }
          records={<ExerciseRecords records={progress.records} />}
        />
        <ExerciseHowTo images={detail.images} instructions={detail.instructions} name={view.name} />
      </div>
    </>
  );
}
