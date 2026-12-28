import type { ReactNode } from 'react';
import Link from '@/components/ui/Link';
import { ActivityIcon } from '@/components/activities/ActivityIcon';
import { isActivityType } from '@/lib/activities/types';

export interface InviteRowData {
  id: string;
  title: string;
  activityType: string;
  /** Já formatados no fuso de quem vê. */
  dayShort: string;
  dayNum: string;
  dayLabel: string;
  time: string;
  place: string;
  /** «Marcado por Ana» ou «És o anfitrião · 2 pedidos». */
  who: string;
  /** «3 vão» ou «2 de 6». */
  count: string;
  /** Estado à direita (Pedido enviado, Cheio, Cancelado…). */
  tag?: string;
  faded?: boolean;
}

/** R70 — Uma linha de treino marcado: dia, título, hora, local, quem marcou e quantos vão. */
export function InviteRow({ row, actions }: { row: InviteRowData; actions?: ReactNode }) {
  const type = isActivityType(row.activityType) ? row.activityType : 'other';
  return (
    <li>
      <Link href={`/invites/${row.id}`} className={row.faded ? 'mg-invites__row mg-invites__row--faded' : 'mg-invites__row'}>
        <span className="mg-invites__day" aria-hidden="true">
          <span className="mg-invites__dow">{row.dayShort}</span>
          <span className="mg-invites__num">{row.dayNum}</span>
        </span>
        <span className="mg-invites__text">
          <span className="mg-invites__title">
            <ActivityIcon type={type} size={12} />
            <span>{row.title}</span>
          </span>
          <span className="mg-invites__meta">
            <span className="mg-visually-hidden">{row.dayLabel}, </span>
            {row.time} · {row.place}
          </span>
          <span className="mg-invites__meta">
            {row.who} · {row.count}
            {row.tag && (
              <>
                {' · '}
                <span className="mg-invites__tag">{row.tag}</span>
              </>
            )}
          </span>
        </span>
      </Link>
      {actions}
    </li>
  );
}
