import Link from '@/components/ui/Link';
import { getTranslations } from 'next-intl/server';
import { Avatar } from '@/components/social/Avatar';
import type { StudentRow } from '@/lib/coach/area';
import { RemindButton } from './RemindButton';
import { EndLinkButton } from './EndLinkButton';

/** Lista de alunos com estado, último treino, treinos por semana, sequência, dias planeados e alertas. */
export async function CoachStudentList({ rows, remind = false, end = false }: { rows: StudentRow[]; remind?: boolean; end?: boolean }) {
  const [t, td] = await Promise.all([getTranslations('coach.students'), getTranslations('fitness.profile.days')]);
  return (
    <ul className="mg-coach-list">
      {rows.map((r) => {
        const s = r.stats;
        const last = s.trainedToday ? t('trainedToday') : s.lastDate ? t('lastDays', { n: s.daysSince ?? 0 }) : t('never');
        const state = s.trainedToday ? 'trained' : r.muted ? 'muted' : r.remindedToday ? 'sent' : 'ready';
        const planned = r.plannedDays.length ? r.plannedDays.map((d) => td(`short.${d}`)).join(' · ') : t('noPlan');
        return (
          <li key={r.linkId} className={s.alerts.length ? 'mg-coach-list__row mg-coach-list__row--alert' : 'mg-coach-list__row'}>
            <div className="mg-coach-list__head">
              <Avatar name={r.name} url={r.avatarUrl} size={40} />
              <span className="mg-coach-list__text">
                <Link href={`/coach/students/${r.studentId}`} className="mg-coach-list__name">
                  {r.name}
                </Link>
                <span className="mg-coach-list__meta">
                  {last} · {t('perWeek', { n: s.thisWeek, avg: s.perWeek })} · {t('streak', { n: s.streak })}
                </span>
                <span className="mg-coach-list__meta">
                  {t('planned', { days: planned })}
                  {r.plannedConfirmed && <span className="mg-coach-list__confirmed"> · {t('confirmed')}</span>}
                  {s.plannedToday && <span className="mg-coach-list__today"> · {t('plannedToday')}</span>}
                </span>
              </span>
            </div>
            {s.alerts.length > 0 && (
              <div className="mg-coach-list__alerts">
                {s.alerts.map((a) => (
                  <span key={a} className="mg-coach-alert">
                    {t(`alerts.${a}`, { n: s.daysSince ?? 0 })}
                  </span>
                ))}
              </div>
            )}
            {(remind || end) && (
              <div className="mg-coach-list__actions">
                <Link href={`/chat/${r.linkId}`} className="mg-coach-chips__chip">
                  {r.unread ? t('messagesUnread', { n: r.unread }) : t('messages')}
                </Link>
                {remind && <RemindButton studentId={r.studentId} state={state} />}
                {end && <EndLinkButton linkId={r.linkId} side="coach" name={r.name} />}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
