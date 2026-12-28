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
import { ExerciseDetail, ExerciseHero, ExerciseHistory, ExerciseHowTo } from '@/components/body/ExerciseDetail';
import { getExerciseProgress } from '@/lib/body/queries';
import { ExerciseTabs } from '@/components/body/ExerciseTabs';
import { CompareBlock } from '@/components/body/CompareBlock';
import { ExerciseProgressChart } from '@/components/body/ExerciseProgressChart';
import { chartWindow } from '@/lib/entitlements/server';
import { compareDates, todayInTz } from '@/lib/dates';
import { ExerciseRecords } from '@/components/body/ExerciseRecords';
import { getStrengthBests } from '@/lib/gamification/server';
import { strengthLevel } from '@/lib/gamification/strength';
import { StrengthRow } from '@/components/gamification/StrengthProgress';
import { ExerciseMenu, DOUBLE_EVENT, MOVE_EVENT, NOTE_EVENT } from '@/components/body/ExerciseMenu';
import { exerciseMenu } from '@/lib/fitness/exercise-view';
import { MessageCircleQuestion } from 'lucide-react';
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

/** R73 — Um exercício: fotos, nível de força, como se faz, Séries / Evolução / Recordes, notas, adicionar a um treino, detalhes e perguntar ao coach; o resto no «…». */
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
  const pair = freeWeightLoad(view) === 'pair';
  const doubled = hasHistory && pair ? await loadDoubled(userId, view.id) : false;
  const menu = exerciseMenu({ custom: view.source === 'CUSTOM', archived: detail.archived, workouts: workouts.length, hasHistory, pair });
  return (
    <>
      {/* Voltar regressa a onde se veio (sessão, treino, mapa, biblioteca); só sem histórico vai à biblioteca. */}
      <BodyHeader
        title={view.name}
        eyebrow
        backHref="/exercises"
        historyBack
        actions={<ExerciseMenu id={view.id} name={view.name} keys={menu} hasNote={!!note} doubled={doubled} />}
      />
      <div className="mg-body-shell__main">
        <ExerciseHero exercise={view} images={detail.images} />
        {/* R73: nível de força numa linha (só a própria pessoa vê). */}
        {strengthLvl && <StrengthRow level={strengthLvl} e1rmGrams={best?.e1rmGrams ?? null} bodyGrams={strength.bodyGrams} load={freeWeightLoad(view)} />}
        <ExerciseHowTo instructions={detail.instructions} />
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
        {/* «As minhas notas» só com nota (escreve-se pelo «…»), com a marca da IA quando é dela. */}
        <NotesCard kind="exercise" targetId={view.id} initial={note?.text ?? null} byAi={note?.byAi} openEvent={NOTE_EVENT} hideEmpty />
        {!detail.archived && <AddToWorkout exerciseId={view.id} workouts={workouts.map((w) => ({ id: w.id, name: w.name, program: w.program.name }))} />}
        <ExerciseDetail exercise={view} level={detail.level} />
        {/* «Corrigir o histórico»: pedidos pelo «…»; aqui ficam só o seletor e as mensagens. */}
        {menu.includes('double') && <DoubleLoadHistory exerciseId={view.id} done={doubled} openEvent={DOUBLE_EVENT} />}
        {menu.includes('move') && <MoveHistory exerciseId={view.id} name={view.name} exercises={sameMeasure} openEvent={MOVE_EVENT} />}
        {coach.studentLink && (
          <Link href={`/tickets/new?exercise=${encodeURIComponent(view.id)}`} className="mg-btn mg-btn--subtle mg-btn--block mg-ex-action">
            <MessageCircleQuestion size={18} aria-hidden="true" /> {t('session.askCoach')}
          </Link>
        )}
      </div>
    </>
  );
}
