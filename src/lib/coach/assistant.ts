import { z } from 'zod';
import type { StudentStats } from './stats';

/**
 * IA assistente do coach (puro, testado): factos sem nomes (alunos como «A1», «A2»…), esquemas, validação,
 * prompts e respostas falsas. O resumo semanal e o relatório mensal são só do coach; a retrospectiva de cada aluno
 * vai para a fila de aprovação e nada chega ao aluno sem o coach aprovar (`aiVisibleToStudent`).
 */
export interface StudentFacts {
  student: string; // alias: A1, A2…
  sessions: number; // treinos na semana analisada
  avgPerWeek: number; // média das 4 semanas anteriores
  weekStreak: number;
  daysSinceLast: number | null;
  prs: number; // recordes batidos na semana
  plannedDaysPerWeek: number;
  alerts: string[]; // 'inactive' | 'drop'
  openQuestions: number;
}

export function studentFacts(alias: string, s: StudentStats, extra: { prs: number; plannedDays: number; openQuestions: number }): StudentFacts {
  return {
    student: alias,
    sessions: s.lastWeek,
    avgPerWeek: s.perWeek,
    weekStreak: s.streak,
    daysSinceLast: s.daysSince,
    prs: extra.prs,
    plannedDaysPerWeek: extra.plannedDays,
    alerts: s.alerts,
    openQuestions: extra.openQuestions,
  };
}

const LANGUAGE: Record<string, string> = { 'pt-PT': 'European Portuguese (Portugal)', 'pt-BR': 'Brazilian Portuguese', en: 'English' };
const RULES =
  'Only use numbers that appear in FACTS. Never give medical, diet or supplement advice and never comment on body weight or appearance. Never invent sessions or exercises.';

/* ── Resumo semanal (coach) + retrospetivas por aluno (para aprovar) ── */
export const weeklySchema = z.object({
  summary: z.string().min(10).max(900),
  highlights: z.array(z.object({ student: z.string().max(8), note: z.string().min(3).max(240) })).max(20),
  retros: z.array(z.object({ student: z.string().max(8), message: z.string().min(10).max(600) })).max(50),
});
export type CoachWeekly = z.infer<typeof weeklySchema>;

export const WEEKLY_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING' },
    highlights: { type: 'ARRAY', items: { type: 'OBJECT', properties: { student: { type: 'STRING' }, note: { type: 'STRING' } }, required: ['student', 'note'] } },
    retros: { type: 'ARRAY', items: { type: 'OBJECT', properties: { student: { type: 'STRING' }, message: { type: 'STRING' } }, required: ['student', 'message'] } },
  },
  required: ['summary', 'highlights', 'retros'],
} as const;

export const WEEKLY_SYSTEM = [
  'You assist a certified strength coach. FACTS lists the coach\'s clients for the week that just ended, identified only by aliases (A1, A2…).',
  'summary: 2–4 sentences for the coach: who needs attention first and why, who is doing well.',
  'highlights: up to one short note per client worth mentioning (alerts, records, drop in frequency, open questions).',
  'retros: exactly one entry per client: a warm, specific 2–3 sentence weekly message the COACH will review, edit and send to that client (second person, encouraging, one concrete focus for next week). Never mention aliases or other clients inside a message.',
  RULES,
].join(' ');

export function weeklyPrompt(facts: StudentFacts[], locale: string): string {
  return `Language: ${LANGUAGE[locale] ?? LANGUAGE['pt-PT']}.\n\nFACTS:\n${JSON.stringify(facts, null, 1)}`;
}

/** Validação: aliases conhecidos e uma retrospetiva por aluno. */
export function checkWeekly(raw: unknown, aliases: string[]): { ok: true; value: CoachWeekly } | { ok: false; reason: string } {
  const p = weeklySchema.safeParse(raw);
  if (!p.success) return { ok: false, reason: 'formato inválido' };
  const known = new Set(aliases);
  if ([...p.data.highlights, ...p.data.retros].some((x) => !known.has(x.student))) return { ok: false, reason: 'aluno desconhecido' };
  const retroFor = new Set(p.data.retros.map((r) => r.student));
  if (aliases.some((a) => !retroFor.has(a))) return { ok: false, reason: 'falta a retrospetiva de algum aluno' };
  if (p.data.retros.some((r) => /\bA\d{1,2}\b/.test(r.message))) return { ok: false, reason: 'alias dentro da mensagem' };
  return { ok: true, value: p.data };
}

export function fakeWeekly(facts: StudentFacts[], locale: string): CoachWeekly {
  const en = locale === 'en';
  const attention = facts.filter((f) => f.alerts.length);
  return {
    summary: en
      ? `${attention.length} of ${facts.length} clients need attention this week. The others kept training.`
      : `${attention.length} de ${facts.length} alunos precisam de atenção nesta semana. Os outros mantiveram os treinos.`,
    highlights: attention.map((f) => ({ student: f.student, note: en ? `${f.sessions} sessions, below the usual ${f.avgPerWeek}.` : `${f.sessions} treinos, abaixo dos ${f.avgPerWeek} habituais.` })),
    retros: facts.map((f) => ({
      student: f.student,
      message: en
        ? `You trained ${f.sessions} times this week. Next week, aim for your ${f.plannedDaysPerWeek || 3} planned days and keep the technique tight.`
        : `Treinaste ${f.sessions} vezes nesta semana. Na próxima, aponta para os ${f.plannedDaysPerWeek || 3} dias planeados e mantém a técnica cuidada.`,
    })),
  };
}

/* ── Relatório mensal de um aluno (coach) ── */
export interface MonthFacts {
  month: string; // YYYY-MM
  sessions: number;
  prevMonthSessions: number;
  weeksWithTraining: number;
  prs: number;
  topExercises: string[]; // nomes dos exercícios mais feitos
  questions: number;
  plannedDaysPerWeek: number;
}

export const monthlySchema = z.object({
  report: z.string().min(20).max(1500),
  focus: z.array(z.string().min(3).max(200)).min(1).max(4),
});
export type CoachMonthly = z.infer<typeof monthlySchema>;

export const MONTHLY_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: { report: { type: 'STRING' }, focus: { type: 'ARRAY', items: { type: 'STRING' } } },
  required: ['report', 'focus'],
} as const;

export const MONTHLY_SYSTEM = [
  'You assist a certified strength coach with a monthly report about one client (no name given).',
  'report: 4–6 sentences for the coach: consistency vs. plan, comparison with the previous month, records, what to adjust in the program.',
  'focus: 1–4 short, concrete suggestions for the coach for next month.',
  RULES,
].join(' ');

export function monthlyPrompt(facts: MonthFacts, locale: string): string {
  return `Language: ${LANGUAGE[locale] ?? LANGUAGE['pt-PT']}.\n\nFACTS:\n${JSON.stringify(facts, null, 1)}`;
}

export function checkMonthly(raw: unknown): { ok: true; value: CoachMonthly } | { ok: false; reason: string } {
  const p = monthlySchema.safeParse(raw);
  return p.success ? { ok: true, value: p.data } : { ok: false, reason: 'formato inválido' };
}

export function fakeMonthly(f: MonthFacts, locale: string): CoachMonthly {
  const en = locale === 'en';
  return {
    report: en
      ? `${f.sessions} sessions in ${f.month} (previous month: ${f.prevMonthSessions}), training in ${f.weeksWithTraining} weeks, with ${f.prs} records.`
      : `${f.sessions} treinos em ${f.month} (mês anterior: ${f.prevMonthSessions}), com treino em ${f.weeksWithTraining} semanas e ${f.prs} recordes.`,
    focus: [en ? 'Keep the planned days steady.' : 'Manter os dias planeados estáveis.'],
  };
}

/* ── Relatório semanal de um aluno (coach): o mesmo formato do mensal, para a semana que acabou ── */
export interface StudentWeekFacts {
  weekStart: string; // domingo (YYYY-MM-DD)
  sessions: number;
  prevWeekSessions: number;
  avgPerWeekLast4: number; // média das 4 semanas anteriores
  sets: number;
  prs: number;
  topExercises: string[];
  questions: number;
  plannedDaysPerWeek: number;
}

export const STUDENT_WEEK_SYSTEM = [
  'You assist a certified strength coach with a weekly report about one client (no name given), for the week that just ended.',
  'report: 3–5 sentences for the coach: training days vs. plan, comparison with the previous week and the 4-week average, records, anything to adjust next week.',
  'focus: 1–3 short, concrete suggestions for the coach for next week.',
  RULES,
].join(' ');

export function studentWeekPrompt(facts: StudentWeekFacts, locale: string): string {
  return `Language: ${LANGUAGE[locale] ?? LANGUAGE['pt-PT']}.\n\nFACTS:\n${JSON.stringify(facts, null, 1)}`;
}

/** Mesmo esquema do mensal (relatório + até 4 focos). */
export const checkStudentWeek = checkMonthly;

export function fakeStudentWeek(f: StudentWeekFacts, locale: string): CoachMonthly {
  const en = locale === 'en';
  return {
    report: en
      ? `${f.sessions} sessions in the week of ${f.weekStart} (previous week: ${f.prevWeekSessions}; 4-week average: ${f.avgPerWeekLast4}), ${f.sets} sets and ${f.prs} records.`
      : `${f.sessions} treinos na semana de ${f.weekStart} (semana anterior: ${f.prevWeekSessions}; média de 4 semanas: ${f.avgPerWeekLast4}), ${f.sets} séries e ${f.prs} recordes.`,
    focus: [en ? 'Keep the planned days for next week.' : 'Manter os dias planeados para a próxima semana.'],
  };
}
