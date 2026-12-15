import type { MapMuscle } from '@/lib/body/muscles';

/**
 * Séries semanais por grupo muscular de um programa. Puro.
 * - Primário conta a série inteira; secundário conta meia (convenção habitual no planeamento de volume).
 * - A base de exercícios só diz «ombros» e «abdominais» (sem separar deltoide anterior/posterior nem oblíquos): cada
 *   um conta uma vez, num grupo só. Antes ia inteiro para as duas partes do mapa e parecia o dobro.
 * - Com mais treinos no programa do que dias de treino por semana, cada treino conta a fração que cabe numa semana
 *   (ex.: 6 treinos em 4 dias → cada treino vale 4/6).
 */
export type VolumeGroup =
  | 'chest' | 'upper-back' | 'trapezius' | 'shoulders' | 'biceps' | 'triceps' | 'forearm' | 'abs' | 'lower-back'
  | 'quadriceps' | 'hamstring' | 'gluteal' | 'calves' | 'adductor' | 'abductors' | 'neck';

export const VOLUME_GROUPS: VolumeGroup[] = [
  'chest', 'upper-back', 'trapezius', 'shoulders', 'biceps', 'triceps', 'forearm', 'abs', 'lower-back',
  'quadriceps', 'hamstring', 'gluteal', 'calves', 'adductor', 'abductors', 'neck',
];

/** Vocabulário da base de exercícios → grupo (cada músculo de origem vai para um só grupo). */
const GROUP_OF: Record<string, VolumeGroup> = {
  abdominals: 'abs',
  abductors: 'abductors',
  adductors: 'adductor',
  biceps: 'biceps',
  calves: 'calves',
  chest: 'chest',
  forearms: 'forearm',
  glutes: 'gluteal',
  hamstrings: 'hamstring',
  lats: 'upper-back',
  'lower back': 'lower-back',
  'middle back': 'upper-back',
  neck: 'neck',
  quadriceps: 'quadriceps',
  shoulders: 'shoulders',
  traps: 'trapezius',
  triceps: 'triceps',
};

/** Partes do mapa que cada grupo pinta. */
export const GROUP_MAP: Record<VolumeGroup, MapMuscle[]> = {
  chest: ['chest'],
  'upper-back': ['upper-back'],
  trapezius: ['trapezius'],
  shoulders: ['front-deltoids', 'back-deltoids'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  forearm: ['forearm'],
  abs: ['abs', 'obliques'],
  'lower-back': ['lower-back'],
  quadriceps: ['quadriceps'],
  hamstring: ['hamstring'],
  gluteal: ['gluteal'],
  calves: ['calves'],
  adductor: ['adductor'],
  abductors: ['abductors'],
  neck: ['neck'],
};

const groupsOf = (muscles: string[]) => [...new Set(muscles.map((m) => GROUP_OF[m]).filter((g): g is VolumeGroup => !!g))];

export interface WeeklyVolume {
  sets: Record<VolumeGroup, number>;
  /** Quanto cada treino vale numa semana (1 = todos os treinos feitos uma vez por semana). */
  factor: number;
  workouts: number;
  daysPerWeek: number | null;
}

export function weeklySetsByMuscle(
  items: { sets: number | null; primary: string[]; secondary: string[]; workoutId?: string }[],
  daysPerWeek: number | null = null,
): WeeklyVolume {
  const workouts = new Set(items.map((i) => i.workoutId ?? '')).size;
  const factor = daysPerWeek && workouts > daysPerWeek ? daysPerWeek / workouts : 1;
  const sets = Object.fromEntries(VOLUME_GROUPS.map((g) => [g, 0])) as Record<VolumeGroup, number>;
  for (const i of items) {
    const n = (i.sets ?? 0) * factor;
    if (!n) continue;
    const primary = groupsOf(i.primary);
    for (const g of primary) sets[g] += n;
    for (const g of groupsOf(i.secondary)) if (!primary.includes(g)) sets[g] += n / 2;
  }
  for (const g of VOLUME_GROUPS) sets[g] = Math.round(sets[g] * 2) / 2; // meias séries, para ler fácil
  return { sets, factor, workouts, daysPerWeek };
}

export type VolumeBand = 'none' | 'low' | 'good' | 'high';

/** Faixa de volume semanal: < 10 séries baixo, 10–20 bom, > 20 alto. */
export function volumeBand(sets: number): VolumeBand {
  if (sets <= 0) return 'none';
  if (sets < 10) return 'low';
  if (sets <= 20) return 'good';
  return 'high';
}
