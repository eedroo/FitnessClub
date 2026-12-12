'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { MAP_MUSCLES, type MapMuscle, type Recovery } from '@/lib/body/muscles';
import { ANTERIOR_SHAPES, POSTERIOR_SHAPES } from '@/lib/body/mapShapes';
import { volumeBand, type VolumeBand } from '@/lib/fitness/volume';
import { BodyView } from './MuscleMap';

const MAP_STATE: Record<VolumeBand, Recovery> = { none: 'rested', low: 'recovering', good: 'just-trained', high: 'just-trained' };

/** Mapa muscular e tabela de séries semanais por músculo de um programa (calculadas a partir dos treinos). */
export function MuscleVolume({ volume }: { volume: Record<MapMuscle, number> }) {
  const t = useTranslations('fitness.volume');
  const tm = useTranslations('body.map');
  const locale = useLocale();
  const [selected, setSelected] = useState<MapMuscle | null>(null);
  const rows = MAP_MUSCLES.filter((m) => volume[m] > 0).sort((a, b) => volume[b] - volume[a]);
  const max = Math.max(1, ...rows.map((m) => volume[m]));
  const fmt = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 1 });
  const recovery = Object.fromEntries(MAP_MUSCLES.map((m) => [m, MAP_STATE[volumeBand(volume[m])]])) as Record<MapMuscle, Recovery>;
  if (!rows.length) return <p className="mg-coach-hint">{t('empty')}</p>;
  return (
    <div className="mg-volume">
      <div className="mg-muscle-map__views mg-volume__map">
        {[
          { shapes: ANTERIOR_SHAPES, label: tm('front') },
          { shapes: POSTERIOR_SHAPES, label: tm('back') },
        ].map((v) => (
          <BodyView
            key={v.label}
            shapes={v.shapes}
            label={v.label}
            recovery={recovery}
            selected={selected}
            onPick={(m) => setSelected((s) => (s === m ? null : m))}
            describe={(m) => `${tm(`muscles.${m}`)}: ${t('sets', { n: fmt(volume[m]) })}`}
          />
        ))}
      </div>
      <p className="mg-volume__legend">
        <span className="mg-volume__dot mg-volume__dot--good" aria-hidden="true" /> {t('legendGood')}
        <span className="mg-volume__dot mg-volume__dot--low" aria-hidden="true" /> {t('legendLow')}
      </p>
      <table className="mg-volume__table">
        <caption className="mg-volume__caption">{t('caption')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('muscle')}</th>
            <th scope="col">{t('perWeek')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => {
            const band = volumeBand(volume[m]);
            return (
              <tr key={m} className={selected === m ? 'mg-volume__row mg-volume__row--selected' : 'mg-volume__row'} onClick={() => setSelected((s) => (s === m ? null : m))}>
                <th scope="row">{tm(`muscles.${m}`)}</th>
                <td>
                  <span className="mg-volume__bar">
                    <span className={`mg-volume__fill mg-volume__fill--${band}`} style={{ width: `${(volume[m] / max) * 100}%` }} />
                  </span>
                  <span className="mg-volume__value">{fmt(volume[m])}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mg-volume__note">{t('note')}</p>
    </div>
  );
}
