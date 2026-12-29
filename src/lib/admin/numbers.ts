import { addDays, compareDates, todayInTz, type DateISO } from '@/lib/dates';
import { weekStartOf } from '@/lib/weeks';
import { ADMIN_TZ } from './home';

/**
 * R84 — Números do admin: do registo ao hábito (funil) e quem volta (semanas de registo). Puro: os dados entram como
 * argumentos. Os dias contam-se no fuso de cada pessoa (dia 0 = o dia em que criou a conta); os grupos e as janelas
 * contam-se no fuso do admin. «Treinar» = sessão terminada com séries ou atividade (quem chama já filtrou).
 */

export interface NumbersUser {
  id: string;
  createdAt: Date;
  timezone: string;
  onboarded: boolean;
}

const dayIn = (d: Date, tz: string): DateISO => todayInTz(tz, d);

/** Dias de calendário de `a` até `b` (b ≥ a ⇒ ≥ 0). */
export function diffDays(a: DateISO, b: DateISO): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** Dias depois do registo (no fuso da pessoa) em que treinou. */
export function trainingOffsets(user: NumbersUser, at: Date[]): Set<number> {
  const start = dayIn(user.createdAt, user.timezone);
  const out = new Set<number>();
  for (const d of at) {
    const n = diffDays(start, dayIn(d, user.timezone));
    if (n >= 0) out.add(n);
  }
  return out;
}

/** Semanas depois do registo: 1.ª = dias 0 a 6, 2.ª = 7 a 13, 4.ª = 21 a 27. */
export const RETURN_WEEKS = { w1: [0, 6], w2: [7, 13], w4: [21, 27] } as const;
export type ReturnWeek = keyof typeof RETURN_WEEKS;
const trainedIn = (offsets: Set<number>, [from, to]: readonly [number, number]) => [...offsets].some((n) => n >= from && n <= to);

// ─── Do registo ao hábito ───────────────────────────────────────────────────────────────────────

export type FunnelKey = 'created' | 'onboarded' | 'first' | 'w2' | 'w4';
export const FUNNEL_LABEL: Record<FunnelKey, string> = {
  created: 'Criaram conta',
  onboarded: 'Acabaram as boas-vindas',
  first: 'Fizeram o primeiro treino',
  w2: 'Treinaram na 2.ª semana',
  w4: 'Treinaram na 4.ª semana',
};
/** Abaixo disto, os números ainda dizem pouco. */
export const FUNNEL_MIN = 20;

export interface Funnel {
  total: number;
  steps: { key: FunnelKey; count: number; pct: number }[];
  /** Passo em que se perde mais gente (de → para), ou null se ninguém se perde. */
  worst: { from: FunnelKey; to: FunnelKey; lost: number } | null;
  few: boolean;
}

/** Contas criadas entre 30 e 60 dias atrás (no fuso do admin): todas já passaram a 4.ª semana. */
export function funnel(users: NumbersUser[], trainings: Map<string, Date[]>, now: Date, tz = ADMIN_TZ): Funnel {
  const today = dayIn(now, tz);
  const cohort = users.filter((u) => {
    const age = diffDays(dayIn(u.createdAt, tz), today);
    return age >= 30 && age <= 60;
  });
  const counts: Record<FunnelKey, number> = { created: cohort.length, onboarded: 0, first: 0, w2: 0, w4: 0 };
  for (const u of cohort) {
    const off = trainingOffsets(u, trainings.get(u.id) ?? []);
    if (u.onboarded) counts.onboarded++;
    if (off.size) counts.first++;
    if (trainedIn(off, RETURN_WEEKS.w2)) counts.w2++;
    if (trainedIn(off, RETURN_WEEKS.w4)) counts.w4++;
  }
  const keys = Object.keys(FUNNEL_LABEL) as FunnelKey[];
  const steps = keys.map((key) => ({ key, count: counts[key], pct: cohort.length ? Math.round((100 * counts[key]) / cohort.length) : 0 }));
  let worst: Funnel['worst'] = null;
  for (let i = 1; i < steps.length; i++) {
    const prev = steps[i - 1]!;
    const cur = steps[i]!;
    const lost = prev.count - cur.count;
    if (lost > 0 && (!worst || lost > worst.lost)) worst = { from: prev.key, to: cur.key, lost };
  }
  return { total: cohort.length, steps, worst, few: cohort.length < FUNNEL_MIN };
}

const STEP_PHRASE: Record<FunnelKey, string> = {
  created: 'o registo',
  onboarded: 'as boas-vindas',
  first: 'o primeiro treino',
  w2: 'a 2.ª semana',
  w4: 'a 4.ª semana',
};

/** «Onde se perde mais gente: entre as boas-vindas e o primeiro treino.» */
export function worstPhrase(f: Funnel): string {
  if (!f.total) return 'Ainda não há contas criadas entre 30 e 60 dias atrás.';
  if (!f.worst) return 'Ninguém se perdeu pelo caminho.';
  return `Onde se perde mais gente: entre ${STEP_PHRASE[f.worst.from]} e ${STEP_PHRASE[f.worst.to]}.`;
}

// ─── Quem volta ─────────────────────────────────────────────────────────────────────────────────

export interface CohortRow {
  /** Domingo da semana de registo (fuso do admin). */
  week: DateISO;
  size: number;
  /** Percentagem inteira, ou null enquanto essa semana não acabou para todas as pessoas do grupo. */
  w1: number | null;
  w2: number | null;
  w4: number | null;
}

/** A semana `w` acabou para esta pessoa? (o último dia da janela já passou no fuso dela) */
function weekOver(u: NumbersUser, w: ReturnWeek, now: Date): boolean {
  const last = addDays(dayIn(u.createdAt, u.timezone), RETURN_WEEKS[w][1]);
  return compareDates(dayIn(now, u.timezone), last) > 0;
}

/** As últimas `weeks` semanas de registo (a mais antiga primeiro), incluindo a atual. */
export function cohorts(users: NumbersUser[], trainings: Map<string, Date[]>, now: Date, weeks = 8, tz = ADMIN_TZ): CohortRow[] {
  const thisWeek = weekStartOf(dayIn(now, tz));
  const rows: CohortRow[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const week = addDays(thisWeek, -7 * i);
    const group = users.filter((u) => weekStartOf(dayIn(u.createdAt, tz)) === week);
    const pct = (w: ReturnWeek): number | null => {
      if (!group.length || !group.every((u) => weekOver(u, w, now))) return null;
      const back = group.filter((u) => trainedIn(trainingOffsets(u, trainings.get(u.id) ?? []), RETURN_WEEKS[w])).length;
      return Math.round((100 * back) / group.length);
    };
    rows.push({ week, size: group.length, w1: pct('w1'), w2: pct('w2'), w4: pct('w4') });
  }
  return rows;
}

/** Desde quando é preciso ler contas para os dois quadros (com folga de fuso). */
export function numbersSince(now: Date, weeks = 8): Date {
  return new Date(now.getTime() - (Math.max(61, weeks * 7) + 2) * 86_400_000);
}

// ─── Traduções dos exercícios ───────────────────────────────────────────────────────────────────

export type InstructionLocale = 'pt-PT' | 'pt-BR';
export const INSTRUCTION_LOCALES: InstructionLocale[] = ['pt-PT', 'pt-BR'];

/** Tem «Como se faz» em inglês e ainda não nesta língua? */
export function missingInstructions(instructions: unknown, locale: InstructionLocale): boolean {
  if (!instructions || typeof instructions !== 'object') return false;
  const m = instructions as Record<string, unknown>;
  const has = (k: string) => Array.isArray(m[k]) && (m[k] as unknown[]).some((x) => typeof x === 'string' && x.trim());
  return has('en') && !has(locale);
}

// ─── Estado dos serviços ────────────────────────────────────────────────────────────────────────

export type Health = 'ok' | 'warn' | 'fail' | 'none' | 'off';
export const HEALTH_LABEL: Record<Health, string> = { ok: 'A funcionar', warn: 'Atenção', fail: 'Parado', none: 'Sem dados', off: 'Desligado' };

/** Tarefas automáticas: a de hora a hora deixa um sinal; mais de 2 h sem ele é atenção, mais de 6 h é parado. */
export function jobsHealth(lastAt: Date | null, configured: boolean, now: Date): Health {
  if (!configured) return 'fail';
  if (!lastAt) return 'none';
  const h = (now.getTime() - lastAt.getTime()) / 3_600_000;
  return h <= 2 ? 'ok' : h <= 6 ? 'warn' : 'fail';
}

/** IA: fila parada há mais de 30 min ou falhas hoje = atenção; fila parada há mais de 3 h = parado. */
export function aiHealth(oldestPending: Date | null, failedToday: number, now: Date): Health {
  const min = oldestPending ? (now.getTime() - oldestPending.getTime()) / 60_000 : 0;
  if (min > 180) return 'fail';
  if (min > 30 || failedToday > 0) return 'warn';
  return 'ok';
}

export function dbHealth(ms: number | null): Health {
  if (ms == null) return 'fail';
  return ms > 500 ? 'warn' : 'ok';
}
