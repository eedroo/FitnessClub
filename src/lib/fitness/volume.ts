import { MAP_MUSCLES, toMapMuscles, type MapMuscle } from '@/lib/body/muscles';

/**
 * Séries semanais por músculo de um programa (cada treino conta uma vez por semana). Puro.
 * Músculo primário conta a série inteira; secundário conta meia (convenção habitual no planeamento de volume).
 */
export function weeklySetsByMuscle(items: { sets: number | null; primary: string[]; secondary: string[] }[]): Record<MapMuscle, number> {
  const out = Object.fromEntries(MAP_MUSCLES.map((m) => [m, 0])) as Record<MapMuscle, number>;
  for (const i of items) {
    const sets = i.sets ?? 0;
    if (!sets) continue;
    const primary = toMapMuscles(i.primary);
    for (const m of primary) out[m] += sets;
    for (const m of toMapMuscles(i.secondary)) if (!primary.includes(m)) out[m] += sets / 2;
  }
  return out;
}

export type VolumeBand = 'none' | 'low' | 'good' | 'high';

/** Faixa de volume semanal: < 10 séries baixo, 10–20 bom, > 20 alto. */
export function volumeBand(sets: number): VolumeBand {
  if (sets <= 0) return 'none';
  if (sets < 10) return 'low';
  if (sets <= 20) return 'good';
  return 'high';
}
