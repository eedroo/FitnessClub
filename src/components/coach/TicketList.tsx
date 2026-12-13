import Link from '@/components/ui/Link';
import { getLocale, getTranslations } from 'next-intl/server';
import type { TicketStatus } from '@prisma/client';
import { exerciseName } from '@/lib/fitness/library';
import { formatInstant } from '@/lib/dates';
import { isAppLocale } from '@/i18n/locales';

export interface TicketRow {
  id: string;
  status: TicketStatus;
  text: string;
  updatedAt: Date;
  exercise: { names: unknown };
  who?: string; // nome do aluno (vista do coach)
}

/** Lista de chamados (fila do coach ou «As minhas dúvidas»). */
export async function TicketList({ rows, tz }: { rows: TicketRow[]; tz: string }) {
  const [t, raw] = await Promise.all([getTranslations('coach.tickets'), getLocale()]);
  const locale = isAppLocale(raw) ? raw : 'pt-PT';
  if (!rows.length) return <p className="mg-coach-hint">{t('empty')}</p>;
  return (
    <ul className="mg-coach-programs__list">
      {rows.map((r) => (
        <li key={r.id}>
          <Link href={`/tickets/${r.id}`} className="mg-session-row">
            <span className="mg-session-row__text">
              <span className="mg-session-row__name">
                {r.who ? `${r.who} · ` : ''}
                {exerciseName(r.exercise.names as Record<string, string>, locale)}
              </span>
              <span className="mg-session-row__meta">{r.text.length > 80 ? `${r.text.slice(0, 80)}…` : r.text}</span>
            </span>
            <span className="mg-session-row__time">
              <span className={`mg-coach-status mg-coach-status--${r.status === 'RESOLVED' ? 'verified' : r.status === 'ANSWERED' ? 'pending' : 'rejected'}`}>{t(`status.${r.status}`)}</span>{' '}
              {formatInstant(r.updatedAt.toISOString(), tz, locale, 'date')}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
