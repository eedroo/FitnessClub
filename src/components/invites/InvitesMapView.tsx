'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown } from 'lucide-react';
import { MapClient } from './MapClient';
import { InviteRow, type InviteRowData } from './InviteRow';
import { samePlace } from '@/lib/social/invite-view';

/**
 * R70 — Mapa dos treinos marcados: tocar num pino mostra o treino (ou os treinos desse sítio) por baixo do mapa, e
 * tocar na linha abre-o. A lista completa fica também por baixo, fechada, para quem usa teclado ou leitor de ecrã.
 */
export function InvitesMapView({ rows }: { rows: (InviteRowData & { lat: number; lng: number })[] }) {
  const t = useTranslations('invites');
  const [at, setAt] = useState<{ lat: number; lng: number } | null>(null);
  const picked = at ? samePlace(rows, at) : [];
  return (
    <>
      <MapClient locate onPick={setAt} pins={rows.map((r) => ({ id: r.id, lat: r.lat, lng: r.lng, type: r.activityType, label: `${r.title} · ${r.dayLabel} ${r.time}` }))} />
      <div aria-live="polite">
        {picked.length > 0 ? (
          <ul className="mg-todo-group mg-invites__list" aria-label={t('mapPicked', { n: picked.length })}>
            {picked.map((r) => (
              <InviteRow key={r.id} row={r} />
            ))}
          </ul>
        ) : (
          <p className="mg-coach-hint">{rows.length ? t('mapHint') : t('mapEmpty')}</p>
        )}
      </div>
      {rows.length > 0 && (
        <details className="mg-guide mg-guide--collapsible">
          <summary className="mg-guide__summary">
            <span>{t('mapAll')}</span>
            <span className="mg-guide__summary-meta">{rows.length}</span>
            <ChevronDown size={18} className="mg-guide__chevron" aria-hidden="true" />
          </summary>
          <ul className="mg-invites__list">
            {rows.map((r) => (
              <InviteRow key={r.id} row={r} />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
