import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { requireStudentAccess } from '@/lib/coach/server';
import { displayName } from '@/lib/coach/notify';
import { getExerciseDetail, getExerciseHistory } from '@/lib/fitness/queries';
import { getExerciseProgress } from '@/lib/body/queries';
import { GlassCard } from '@/components/ui/GlassCard';
import { BodyHeader } from '@/components/body/BodyHeader';
import { ExerciseHistory } from '@/components/body/ExerciseDetail';
import { ExerciseTabs } from '@/components/body/ExerciseTabs';
import { CompareBlock } from '@/components/body/CompareBlock';
import { ExerciseProgressChart } from '@/components/body/ExerciseProgressChart';
import { ExerciseRecords } from '@/components/body/ExerciseRecords';
import { timeUnit } from '@/lib/fitness/duration';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('fitness.exercises');
  return { title: t('title') };
}

/** Histórico de um exercício do aluno, visto pelo coach (séries, evolução e recordes do aluno, não os do coach). */
export default async function CoachStudentExercisePage({ params }: { params: { id: string; eid: string } }) {
  const { userId, locale } = await bodyPage();
  const studentId = params.id.slice(0, 40);
  await requireStudentAccess(userId, studentId);
  const id = decodeURIComponent(params.eid).slice(0, 191);
  const [t, tc, detail, history, progress, student, name] = await Promise.all([
    getTranslations('fitness'),
    getTranslations('coach.review'),
    getExerciseDetail(studentId, id, locale),
    getExerciseHistory(studentId, id),
    getExerciseProgress(studentId, id),
    db.user.findUnique({ where: { id: studentId }, select: { timezone: true } }),
    displayName(studentId),
  ]);
  if (!detail) notFound();
  return (
    <>
      <BodyHeader title={detail.view.name} backHref={`/coach/students/${studentId}?tab=workouts`} historyBack />
      <div className="mg-body-shell__main">
        <p className="mg-coach-hint">{tc('historyOf', { name })}</p>
        <ExerciseTabs
          sets={
            <>
              {progress.comparison && <CompareBlock comparison={progress.comparison} />}
              <GlassCard title={t('history.title')}>
                <ExerciseHistory groups={history} timezone={student?.timezone ?? 'UTC'} unit={timeUnit(detail.view)} />
              </GlassCard>
            </>
          }
          progress={
            <ExerciseProgressChart
              limitMonths={null}
              sessions={progress.sessions.map((s) => ({ date: s.date, bestWeightGrams: s.bestWeightGrams, e1rmGrams: s.summary.bestE1rmGrams, volumeGrams: s.summary.volumeGrams }))}
            />
          }
          records={<ExerciseRecords records={progress.records} />}
        />
      </div>
    </>
  );
}
