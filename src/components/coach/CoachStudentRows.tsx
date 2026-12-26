import { getTranslations } from 'next-intl/server';
import { ChevronRight } from 'lucide-react';
import Link from '@/components/ui/Link';
import { Avatar } from '@/components/social/Avatar';
import { WeekDots } from '@/components/coach/WeekDots';
import type { StudentRow } from '@/lib/coach/area';
import { lastLine, weekDots } from '@/lib/coach/student-file';
import type { AppLocale } from '@/i18n/locales';

/**
 * R58 — Linha de aluno (StudentRow): avatar, nome, último treino, a semana em sete pontos, o estado de atenção
 * (StatusChip `--warning`) e mensagens por ler. Toca para abrir a ficha.
 */
export async function CoachStudentRows({ rows, locale }: { rows: StudentRow[]; locale: AppLocale }) {
  const t = await getTranslations('coach.studentRow');
  return (
    <ul className="mg-student-rows">
      {rows.map((r) => {
        const s = r.stats;
        const l = lastLine(s, locale);
        const last = t(l.key, l.params);
        const dots = weekDots(r.today, r.plannedDays, r.weekTrained);
        const planned = dots.filter((d) => d.state !== 'rest').length;
        const alert = s.alerts.includes('inactive') ? t('chipDays', { n: s.daysSince ?? 0 }) : s.alerts.length ? t('chipDrop') : null;
        return (
          <li key={r.linkId}>
            <Link href={`/coach/students/${r.studentId}`} className="mg-student-rows__row">
              <Avatar name={r.name} url={r.avatarUrl} size={44} />
              <span className="mg-student-rows__body">
                <span className="mg-student-rows__name">{r.name}</span>
                <span className="mg-student-rows__sub">{last}</span>
                <WeekDots dots={dots} label={t('weekLabel', { done: r.weekTrained.length, planned })} />
              </span>
              {alert && <span className="mg-status-chip mg-status-chip--warning">{alert}</span>}
              {r.unread > 0 && (
                <span className="mg-student-rows__unread" aria-label={t('unread', { n: r.unread })}>
                  {r.unread}
                </span>
              )}
              <ChevronRight size={20} className="mg-student-rows__chevron" aria-hidden="true" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
