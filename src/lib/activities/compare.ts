import { activityGroup, type ActivityType } from './types';

/**
 * R78 — Atividade aberta (puro): ritmo a partir do tempo e da distância (min/km; km/h nos tipos de bicicleta) e a
 * comparação de cada número com a última atividade anterior do mesmo tipo. Quem compara diz só «mais», «menos» ou
 * «igual»; nenhum valor é um erro.
 */
export interface ActivityNumbers {
  type: ActivityType;
  durationSec: number;
  distanceMeters: number | null;
  effort: number | null;
}

export type Pace = { kind: 'minPerKm'; secPerKm: number } | { kind: 'kmh'; kmh: number };

export function activityPace(a: Pick<ActivityNumbers, 'type' | 'durationSec' | 'distanceMeters'>): Pace | null {
  if (!a.distanceMeters || a.distanceMeters <= 0 || a.durationSec <= 0) return null;
  const km = a.distanceMeters / 1000;
  if (activityGroup(a.type) === 'cycling') return { kind: 'kmh', kmh: Math.round((km / (a.durationSec / 3600)) * 10) / 10 };
  return { kind: 'minPerKm', secPerKm: Math.round(a.durationSec / km) };
}

export type Trend = 'more' | 'less' | 'same';
export interface Delta {
  trend: Trend;
  /** Diferença absoluta (segundos, metros, s/km, km/h ou pontos de esforço). */
  diff: number;
  /** Percentagem face à anterior (tempo e distância). */
  pct: number | null;
}

const delta = (cur: number, prev: number, withPct: boolean): Delta => {
  const diff = cur - prev;
  return { trend: diff > 0 ? 'more' : diff < 0 ? 'less' : 'same', diff: Math.abs(diff), pct: withPct && prev > 0 ? Math.round((Math.abs(diff) / prev) * 1000) / 10 : null };
};

export interface ActivityComparison {
  time: Delta | null;
  distance: Delta | null;
  /** No ritmo em min/km, `less` quer dizer mais rápido; em km/h, `more` é mais rápido. */
  pace: (Delta & { kind: Pace['kind']; faster: boolean | null }) | null;
  effort: Delta | null;
}

/** Cada número comparado com a anterior do mesmo tipo (só os que existem nas duas). */
export function compareActivity(cur: ActivityNumbers, prev: ActivityNumbers | null): ActivityComparison | null {
  if (!prev || prev.type !== cur.type) return null;
  const a = activityPace(cur);
  const b = activityPace(prev);
  let pace: ActivityComparison['pace'] = null;
  if (a && b && a.kind === b.kind) {
    const d = a.kind === 'kmh' ? delta(a.kmh, (b as { kmh: number }).kmh, false) : delta(a.secPerKm, (b as { secPerKm: number }).secPerKm, false);
    if (a.kind === 'kmh') d.diff = Math.round(d.diff * 10) / 10;
    pace = { ...d, kind: a.kind, faster: d.trend === 'same' ? null : a.kind === 'kmh' ? d.trend === 'more' : d.trend === 'less' };
  }
  return {
    time: delta(cur.durationSec, prev.durationSec, true),
    distance: cur.distanceMeters != null && prev.distanceMeters != null ? delta(cur.distanceMeters, prev.distanceMeters, true) : null,
    pace,
    effort: cur.effort != null && prev.effort != null ? delta(cur.effort, prev.effort, false) : null,
  };
}
