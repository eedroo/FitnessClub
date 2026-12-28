import { z } from 'zod';

/** Grupos (Fase C3). Puro: validação, limites da meta, ranking da semana e quem cumpriu. */
export const GOAL_KINDS = ['SESSIONS', 'MINUTES', 'XP'] as const;
export type GoalKind = (typeof GOAL_KINDS)[number];

export const GOAL_LIMITS: Record<GoalKind, { min: number; max: number; default: number }> = {
  SESSIONS: { min: 1, max: 14, default: 3 },
  MINUTES: { min: 10, max: 1500, default: 150 },
  XP: { min: 50, max: 5000, default: 300 },
};

export const MAX_GROUP_MEMBERS = 50;
export const MAX_GROUPS_PER_USER = 20;

export const groupSchema = z
  .object({
    name: z.string().trim().min(2).max(40),
    description: z
      .string()
      .trim()
      .max(200)
      .nullable()
      .transform((v) => v || null),
    isPublic: z.boolean(),
    goalKind: z.enum(GOAL_KINDS),
    goalTarget: z.number().int(),
  })
  .refine((g) => g.goalTarget >= GOAL_LIMITS[g.goalKind].min && g.goalTarget <= GOAL_LIMITS[g.goalKind].max, { path: ['goalTarget'] });

export type GroupInput = z.input<typeof groupSchema>;

export interface WeekStat {
  userId: string;
  sessions: number; // sessões com séries + atividades
  minutes: number;
  xp: number;
}

export const statFor = (s: WeekStat, kind: GoalKind) => (kind === 'SESSIONS' ? s.sessions : kind === 'MINUTES' ? s.minutes : s.xp);

/** Ranking da semana pela meta do grupo (empates: mais XP, depois mais minutos). */
export function ranking(stats: WeekStat[], kind: GoalKind, target: number) {
  return [...stats]
    .sort((a, b) => statFor(b, kind) - statFor(a, kind) || b.xp - a.xp || b.minutes - a.minutes)
    .map((s, i) => ({ ...s, place: i + 1, value: statFor(s, kind), met: statFor(s, kind) >= target, progress: Math.min(1, statFor(s, kind) / target) }));
}

/** Código do link de convite: 10 caracteres sem ambiguidades (sem 0/O, 1/l). */
export function inviteCode(random: () => number = Math.random): string {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from({ length: 10 }, () => abc[Math.floor(random() * abc.length)]).join('');
}

/** R71 — Passo dos botões − e + da meta: 1 treino, 10 minutos, 50 XP (sempre dentro dos limites). */
export const GOAL_STEP: Record<GoalKind, number> = { SESSIONS: 1, MINUTES: 10, XP: 50 };

export function stepGoal(kind: GoalKind, value: number, dir: 1 | -1): number {
  const { min, max } = GOAL_LIMITS[kind];
  const step = GOAL_STEP[kind];
  // Fora do passo (escrito à mão), o primeiro toque arredonda para o passo seguinte nessa direção.
  const next = dir > 0 ? Math.floor(value / step) * step + step : Math.ceil(value / step) * step - step;
  return Math.max(min, Math.min(max, next));
}

/** R71 — O meu progresso para a meta de um grupo (os meus números calculados uma vez para todos os grupos). */
export function goalProgress(stat: WeekStat | undefined, kind: GoalKind, target: number) {
  const value = stat ? statFor(stat, kind) : 0;
  return { value, progress: Math.min(1, value / target), met: value >= target };
}

/** R71 — As primeiras `n` linhas da semana e, se eu estiver mais abaixo, também a minha. */
export function topWithMe<T extends { userId: string }>(rows: T[], meId: string, n = 5): { top: T[]; me: T | null; hidden: number } {
  const top = rows.slice(0, n);
  const mine = rows.findIndex((r) => r.userId === meId);
  return { top, me: mine >= n ? rows[mine]! : null, hidden: Math.max(0, rows.length - n) };
}

/** R71 — O que se vê de um grupo: membro (tudo), visitante de um grupo público (meta e quantos são, sem nomes) ou nada. */
export function groupAccess(member: boolean, isPublic: boolean): 'member' | 'visitor' | 'none' {
  if (member) return 'member';
  return isPublic ? 'visitor' : 'none';
}
