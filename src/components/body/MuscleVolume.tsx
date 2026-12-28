'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { MAP_MUSCLES, type MapMuscle, type Recovery } from '@/lib/body/muscles';
import { ANTERIOR_SHAPES, POSTERIOR_SHAPES } from '@/lib/body/mapShapes';
import { GROUP_MAP, VOLUME_GROUPS, volumeBand, type VolumeBand, type VolumeGroup, type WeeklyVolume } from '@/lib/fitness/volume';
import { BodyView } from './MuscleMap';

const MAP_STATE: Record<VolumeBand, Recovery> = { none: 'rested', low: 'recovering', good: 'just-trained', high: 'just-trained' };
const GROUP_OF_PART = Object.fromEntries(VOLUME_GROUPS.flatMap((g) => GROUP_MAP[g].map((m) => [m, g]))) as Partial<Record<MapMuscle, VolumeGroup>>;

/**
 * Mapa muscular e tabela de séries semanais por grupo muscular: de um programa (calculadas a partir dos treinos, só o
 * coach vê) ou feitas nos últimos 7 dias (ficha do aluno e relatório da semana que o coach envia).
 */
export function MuscleVolume({
  volume: weekly,
  emptyText,
  caption,
  tableOnly,
  done,
}: {
  volume: WeeklyVolume;
  emptyText?: string;
  caption?: string;
  /** Só a tabela, sem o mapa nem a legenda (dentro de um treino). */
  tableOnly?: boolean;
  /** R64: séries feitas pelo aluno (últimos 7 dias), numa coluna ao lado do planeado. */
  done?: Record<VolumeGroup, number>;
}) {
  const t = useTranslations('fitness.volume');
  const tm = useTranslations('body.map');
  const locale = useLocale();
  const volume = weekly.sets;
  const [selected, setSelected] = useState<VolumeGroup | null>(null);
  const rows = VOLUME_GROUPS.filter((g) => volume[g] > 0 || (done?.[g] ?? 0) > 0).sort((a, b) => volume[b] - volume[a]);
  const max = Math.max(1, ...rows.map((g) => volume[g]));
  const fmt = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 1 });
  const label = (g: VolumeGroup) => (g === 'front-delts' || g === 'side-delts' || g === 'rear-delts' ? t(`delts.${g}`) : tm(`muscles.${g}`));
  const partValue = (m: MapMuscle) => {
    const g = GROUP_OF_PART[m];
    return g ? volume[g] : 0;
  };
  const recovery = Object.fromEntries(MAP_MUSCLES.map((m) => [m, MAP_STATE[volumeBand(partValue(m))]])) as Record<MapMuscle, Recovery>;
  const pick = (m: MapMuscle) => {
    const g = GROUP_OF_PART[m] ?? null;
    setSelected((s) => (s === g ? null : g));
  };
  if (!rows.length) return <p className="mg-coach-hint">{emptyText ?? t('empty')}</p>;
  return (
    <div className="mg-volume">
      {!tableOnly && (
      <>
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
            selected={selected ? GROUP_MAP[selected][0] ?? null : null}
            onPick={pick}
            describe={(m) => `${tm(`muscles.${m}`)}: ${t('sets', { n: fmt(partValue(m)) })}`}
          />
        ))}
      </div>
      <p className="mg-volume__legend">
        <span className="mg-volume__dot mg-volume__dot--good" aria-hidden="true" /> {t('legendGood')}
        <span className="mg-volume__dot mg-volume__dot--low" aria-hidden="true" /> {t('legendLow')}
      </p>
      </>
      )}
      <table className="mg-volume__table">
        <caption className="mg-volume__caption">{caption ?? t('caption')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('muscle')}</th>
            <th scope="col">{t('perWeek')}</th>
            {done && <th scope="col">{t('doneWeek')}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((g) => {
            const band = volumeBand(volume[g]);
            return (
              <tr key={g} className={selected === g ? 'mg-volume__row mg-volume__row--selected' : 'mg-volume__row'} onClick={() => setSelected((s) => (s === g ? null : g))}>
                <th scope="row">{label(g)}</th>
                <td>
                  <span className="mg-volume__bar">
                    <span className={`mg-volume__fill mg-volume__fill--${band}`} style={{ width: `${(volume[g] / max) * 100}%` }} />
                  </span>
                  <span className="mg-volume__value">{fmt(volume[g])}</span>
                </td>
                {done && <td className="mg-volume__done">{fmt(done[g] ?? 0)}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mg-volume__note">{t('note')}</p>
      {weekly.factor < 1 && weekly.daysPerWeek && <p className="mg-volume__note">{t('scaled', { workouts: weekly.workouts, days: weekly.daysPerWeek })}</p>}
    </div>
  );
}
