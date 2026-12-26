import { getTranslations } from 'next-intl/server';
import { Check } from 'lucide-react';
import Link from '@/components/ui/Link';
import { Avatar } from '@/components/social/Avatar';
import { RemindButton } from '@/components/coach/RemindButton';
import type { TodayWorkoutItem } from '@/lib/coach/today';

/**
 * R57 — «Treinos de hoje» no Hoje do coach: feito (por comentar / comentado; toca para abrir o treino e comentar),
 * planeado e por fazer («Lembrar», ou «Mensagem» se o aluno silenciou os lembretes) e, no fim, treinos de ontem e
 * anteontem ainda por comentar.
 */
export async function CoachTodayWorkouts({ items, total, done, showAll }: { items: TodayWorkoutItem[]; total: number; done: number; showAll: boolean }) {
  const t = await getTranslations('coach.todayWorkouts');
  const shown = showAll ? items : items.slice(0, 3);
  return (
    <section className="mg-todo-group" aria-labelledby="coach-today-workouts">
      <h2 id="coach-today-workouts" className="mg-todo-group__title">
        {t('title')}
        {total > 0 && <span className="mg-coach-today__meta">{t('done', { done, total })}</span>}
      </h2>
      {items.length ? (
        <ul className="mg-todo">
          {shown.map((i) => {
            if (i.kind === 'done') {
              const what = t('what', { workout: i.workout ?? t('free'), min: i.minutes });
              const state = t(i.commented ? 'commented' : 'toComment');
              const sub = i.daysAgo ? `${t(i.daysAgo === 1 ? 'yesterday' : 'twoDaysAgo')} · ${what}. ${state}` : `${what}. ${state}`;
              return (
                <li key={i.sessionId} className="mg-todo__row">
                  <Avatar name={i.name} url={i.avatarUrl} size={40} />
                  <Link href={`/coach/students/${i.studentId}/sessions/${i.sessionId}`} className="mg-todo__body mg-todo__link">
                    <span className="mg-todo__title">{i.name}</span>
                    <span className="mg-todo__sub">{sub}</span>
                  </Link>
                  {i.daysAgo === 0 && (
                    <span className="mg-coach-today__done">
                      <Check size={16} strokeWidth={2.25} aria-hidden="true" />
                      {t('doneShort')}
                    </span>
                  )}
                </li>
              );
            }
            return (
              <li key={`p-${i.studentId}`} className="mg-todo__row">
                <Avatar name={i.name} url={i.avatarUrl} size={40} />
                <Link href={`/coach/students/${i.studentId}`} className="mg-todo__body mg-todo__link">
                  <span className="mg-todo__title">{i.name}</span>
                  <span className="mg-todo__sub">{i.workout ?? t('planned')}</span>
                </Link>
                <div className="mg-todo__action">
                  {i.remind === 'muted' ? (
                    <Link href={`/chat/${i.linkId}`} className="mg-todo__chip">
                      {t('message')}
                    </Link>
                  ) : (
                    <RemindButton studentId={i.studentId} state={i.remind} />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mg-todo-group__done">{t('empty')}</p>
      )}
      {!showAll && items.length > 3 && (
        <Link href="/coach?treinos=all" replace className="mg-todo-group__more" scroll={false}>
          {t('seeAll', { n: items.length })}
        </Link>
      )}
    </section>
  );
}
