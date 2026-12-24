import { getTranslations } from 'next-intl/server';
import { ChevronRight, Dumbbell } from 'lucide-react';
import Link from '@/components/ui/Link';
import { Avatar } from '@/components/social/Avatar';
import { formatDayMonth, formatTimeInTz, formatWeekdayLong } from '@/lib/dates';
import { intlLocale, type AppLocale } from '@/i18n/locales';
import { formatGramsAsKg } from '@/lib/weight';
import { threadSetsLine } from '@/lib/coach/session-thread';
import type { SessionThread, ThreadExercise } from '@/lib/coach/session-thread-server';

/** R55 — Topo do treino e mensagens da conversa (servidor). O campo de escrita é o `ThreadComposer`. */
export async function SessionThreadView({ thread, locale, tz }: { thread: SessionThread; locale: AppLocale; tz: string }) {
  const [t, tm] = await Promise.all([getTranslations('coach.thread'), getTranslations('fitness.day.metrics')]);
  const loc = intlLocale(locale);
  const kg = (g: number) => formatGramsAsKg(g, loc);
  const exById = new Map(thread.exercises.map((x) => [x.id, x]));
  const setsLine = (x: ThreadExercise) => threadSetsLine(x.sets, kg);
  // Aluno: a sessão completa; coach: a sessão do aluno (só com o vínculo ativo — com ele terminado a ficha não abre).
  const sessionHref = thread.role === 'student' ? `/sessions/${thread.sessionId}` : thread.linkActive ? `/coach/students/${thread.ownerId}/sessions/${thread.sessionId}` : null;
  const head = (
    <>
      <span className="mg-thread-head__date">{t('workoutOf', { date: `${locale === 'en' ? formatWeekdayLong(thread.date, locale) : formatWeekdayLong(thread.date, locale).toLocaleLowerCase(loc)}, ${formatDayMonth(thread.date, locale)}` })}</span>
      <span className="mg-thread-head__name">{thread.workout ?? t('freeWorkout')}</span>
      <dl className="mg-thread-head__stats">
        <div>
          <dt>{tm('sets')}</dt>
          <dd>{thread.totals.sets}</dd>
        </div>
        <div>
          <dt>{tm('volume')}</dt>
          <dd>{tm('kg', { kg: kg(thread.totals.volumeGrams) })}</dd>
        </div>
        <div>
          <dt>{tm('reps')}</dt>
          <dd>{thread.totals.reps}</dd>
        </div>
        <div>
          <dt>{t('time')}</dt>
          <dd>{tm('minutes', { n: Math.max(1, Math.round((thread.totals.durationSec ?? 0) / 60)) })}</dd>
        </div>
      </dl>
    </>
  );
  const mineKind = thread.role === 'coach' ? 'comment' : 'reply';
  return (
    <>
      {sessionHref ? (
        <Link href={sessionHref} className="mg-thread-head" aria-label={t('openSession')}>
          <span className="mg-thread-head__body">{head}</span>
          <ChevronRight size={20} aria-hidden="true" className="mg-thread-head__chevron" />
        </Link>
      ) : (
        <div className="mg-thread-head">
          <span className="mg-thread-head__body">{head}</span>
        </div>
      )}
      {thread.items.length === 0 ? (
        <p className="mg-coach-hint mg-thread__empty">{t('empty')}</p>
      ) : (
        <ol className="mg-thread" aria-label={t('messages')}>
          {thread.items.map((i) => {
            const mine = i.kind === mineKind;
            const who = i.kind === 'comment' ? thread.coachName : thread.studentName;
            const ex = i.kind === 'comment' && i.exerciseId ? exById.get(i.exerciseId) : null;
            return (
              <li key={i.id} className={`mg-thread__msg${mine ? ' mg-thread__msg--mine' : ''}`}>
                {!mine && <Avatar name={who} size={32} />}
                <div className="mg-thread__bubble">
                  {ex && (
                    <p className="mg-thread__exercise">
                      <Dumbbell size={14} aria-hidden="true" /> {ex.name}, {setsLine(ex)}
                    </p>
                  )}
                  <p className="mg-thread__text">{i.text}</p>
                  <p className="mg-thread__meta">{mine ? formatTimeInTz(i.at.toISOString(), tz) : `${who}, ${formatTimeInTz(i.at.toISOString(), tz)}`}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
