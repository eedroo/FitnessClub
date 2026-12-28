import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Plus } from 'lucide-react';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { listExercises, recentExerciseRows } from '@/lib/fitness/queries';
import { pickRecent, recentBest } from '@/lib/fitness/exercise-browse';
import { addDays, compareDates, todayInTz } from '@/lib/dates';
import { intlLocale } from '@/i18n/locales';
import { formatGramsAsKg } from '@/lib/weight';
import { formatDuration, timeUnit } from '@/lib/fitness/duration';
import Link from '@/components/ui/Link';
import { BodyHeader } from '@/components/body/BodyHeader';
import { ExerciseList, type RecentItem } from '@/components/body/ExerciseList';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('fitness.exercises');
  return { title: t('title') };
}

/** R72 — Biblioteca: pesquisa, Biblioteca / Os meus, filtros em folha, «Feitos há pouco» e a lista toda. */
export default async function ExercisesRoute({ searchParams }: { searchParams: { tab?: string } }) {
  const { userId, locale } = await bodyPage();
  const [t, exercises, rows, user] = await Promise.all([
    getTranslations('fitness'),
    listExercises(userId, locale),
    recentExerciseRows(userId),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
  ]);
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const today = todayInTz(user?.timezone ?? 'UTC');
  const il = intlLocale(locale);
  const weekday = new Intl.DateTimeFormat(il, { weekday: 'long', timeZone: 'UTC' });
  const short = new Intl.DateTimeFormat(il, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const when = (d: string) =>
    d === today
      ? t('exercises.today')
      : d === addDays(today, -1)
        ? t('exercises.yesterday')
        : compareDates(d, addDays(today, -6)) >= 0
          ? weekday.format(new Date(`${d}T00:00:00Z`))
          : short.format(new Date(`${d}T00:00:00Z`)).replace('.', '');
  const recent: RecentItem[] = pickRecent(rows, new Set(byId.keys())).map((r) => {
    const ex = byId.get(r.exerciseId)!;
    const b = recentBest(r, ex.measure);
    const best = !b
      ? null
      : b.kind === 'weight'
        ? `${formatGramsAsKg(b.grams, il)} kg`
        : b.kind === 'reps'
          ? t('exercises.repsN', { n: b.reps })
          : `${formatDuration(b.sec, timeUnit(ex), il)} ${timeUnit(ex) === 'min' ? 'min' : 's'}`;
    return { id: ex.id, line: best ? t('exercises.lastWithBest', { when: when(r.date), best }) : t('exercises.last', { when: when(r.date) }) };
  });
  return (
    <>
      <BodyHeader
        title={t('exercises.title')}
        backHref="/programs"
        backLabel={t('nav.workouts')}
        actions={
          <Link href="/exercises/new" className="mg-header-plus" aria-label={t('custom.newAria')}>
            <Plus size={22} aria-hidden="true" />
          </Link>
        }
      />
      <div className="mg-body-shell__main">
        <ExerciseList exercises={exercises} recent={recent} initialTab={searchParams.tab === 'mine' ? 'mine' : 'all'} />
      </div>
    </>
  );
}
