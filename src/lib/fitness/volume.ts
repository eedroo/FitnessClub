import type { MapMuscle } from '@/lib/body/muscles';

/**
 * Séries semanais por grupo muscular de um programa. Puro.
 * - Primário conta a série inteira; secundário conta meia (convenção habitual no planeamento de volume).
 * - A base de exercícios só diz «ombros»: R60 separa o deltoide anterior, lateral e posterior pelo exercício
 *   (`deltHead`: desenvolvimento e supino → anterior; elevação lateral e remada alta → lateral; crucifixo inverso,
 *   face pull e remadas → posterior). «Abdominais» continua um grupo só.
 * - Com mais treinos no programa do que dias de treino por semana, cada treino conta a fração que cabe numa semana
 *   (ex.: 6 treinos em 4 dias → cada treino vale 4/6).
 */
export type VolumeGroup =
  | 'chest' | 'upper-back' | 'trapezius' | 'front-delts' | 'side-delts' | 'rear-delts' | 'biceps' | 'triceps' | 'forearm' | 'abs' | 'lower-back'
  | 'quadriceps' | 'hamstring' | 'gluteal' | 'calves' | 'adductor' | 'abductors' | 'neck';

export const VOLUME_GROUPS: VolumeGroup[] = [
  'chest', 'upper-back', 'trapezius', 'front-delts', 'side-delts', 'rear-delts', 'biceps', 'triceps', 'forearm', 'abs',
  'lower-back', 'quadriceps', 'hamstring', 'gluteal', 'calves', 'adductor', 'abductors', 'neck',
];

/** Vocabulário da base de exercícios → grupo (cada músculo de origem vai para um só grupo). */
const GROUP_OF: Record<string, VolumeGroup | 'shoulders'> = {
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
  'front-delts': ['front-deltoids'],
  // O mapa só tem a parte da frente e a de trás do deltoide: o lateral aparece só na tabela.
  'side-delts': [],
  'rear-delts': ['back-deltoids'],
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

export type DeltHead = 'front-delts' | 'side-delts' | 'rear-delts';

const REAR = /rear|reverse .*fl|face pull|pull apart|back fl|external rotation|internal rotation|cuban|posterior|bent over .*lateral|invers|rota[cç][aã]o|crucifixo invertido/;
const SIDE = /lateral|upright|high pull|scaption|deltoid raise|side raise|y raise|crucifix|halo|shoulder raise|circles|cars/;
const PULL = /row|pull|chin|remada|puxada|barra fixa/;
const FRONT = /front|frontal|desenvolvimento|supino|flex[aã]o|paralela|press|jerk|push|thrust|military|arnold|handstand|pike|throw|dip|bench|fly|flye|chest|raise|snatch|clean/;

/**
 * R60: que cabeça do deltoide um exercício de «ombros» trabalha, pelo nome (id da base + nomes nas línguas). Sem
 * pistas no nome, pelos outros músculos: com peito ou tríceps empurra (anterior); com dorsais, meio das costas ou
 * trapézio puxa (posterior); senão, lateral.
 */
export function deltHead(text: string, primary: string[], secondary: string[]): DeltHead {
  const t = text.toLowerCase().replace(/[_-]+/g, ' ');
  if (REAR.test(t)) return 'rear-delts';
  if (SIDE.test(t)) return 'side-delts';
  if (PULL.test(t)) return 'rear-delts';
  if (FRONT.test(t)) return 'front-delts';
  const others = [...primary, ...secondary];
  if (others.some((m) => m === 'chest' || m === 'triceps')) return 'front-delts';
  if (others.some((m) => m === 'lats' || m === 'middle back' || m === 'traps')) return 'rear-delts';
  return 'side-delts';
}

const groupsOf = (muscles: string[], head: () => DeltHead) => [
  ...new Set(muscles.map((m) => GROUP_OF[m]).filter((g) => !!g).map((g) => (g === 'shoulders' ? head() : (g as VolumeGroup)))),
];

export interface WeeklyVolume {
  sets: Record<VolumeGroup, number>;
  /** Quanto cada treino vale numa semana (1 = todos os treinos feitos uma vez por semana). */
  factor: number;
  workouts: number;
  daysPerWeek: number | null;
}

export function weeklySetsByMuscle(
  items: { sets: number | null; primary: string[]; secondary: string[]; workoutId?: string; /** id + nomes do exercício (R60: deltoide). */ name?: string }[],
  daysPerWeek: number | null = null,
): WeeklyVolume {
  const workouts = new Set(items.map((i) => i.workoutId ?? '')).size;
  const factor = daysPerWeek && workouts > daysPerWeek ? daysPerWeek / workouts : 1;
  const sets = Object.fromEntries(VOLUME_GROUPS.map((g) => [g, 0])) as Record<VolumeGroup, number>;
  for (const i of items) {
    const n = (i.sets ?? 0) * factor;
    if (!n) continue;
    const head = () => deltHead(i.name ?? '', i.primary, i.secondary);
    const primary = groupsOf(i.primary, head);
    for (const g of primary) sets[g] += n;
    for (const g of groupsOf(i.secondary, head)) if (!primary.includes(g)) sets[g] += n / 2;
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

/** Texto do exercício para `deltHead`: o id (a base usa nomes em inglês) e os nomes guardados em cada língua. */
export function exerciseText(id: string, names: unknown): string {
  const n = names && typeof names === 'object' ? Object.values(names as Record<string, unknown>).filter((v) => typeof v === 'string') : [];
  return [id, ...n].join(' ');
}
