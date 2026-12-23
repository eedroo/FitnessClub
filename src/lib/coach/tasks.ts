/**
 * R49 — O que o coach pediu e ainda falta fazer (CoachTasks, no Hoje). Puro: recebe o estado de cada pedido e devolve
 * as linhas por ordem (dias da semana, foto, formulários, anamnese, relatório por ler). Cada linha desaparece quando
 * o pedido fica feito; sem vínculo ativo, não há linhas.
 */
export type CoachTask =
  | { kind: 'weekPlan'; id: string; href: string; thisWeek: boolean }
  | { kind: 'photo'; id: 'photo'; href: string }
  | { kind: 'form'; id: string; href: string; name: string; questions: number }
  | { kind: 'anamnesis'; id: 'anamnesis'; href: string; update: boolean }
  | { kind: 'report'; id: string; href: string; monthly: boolean };

export type CoachTasksInput = {
  active: boolean;
  weekPlan: { id: string; weekStart: string; today: string } | null;
  photoAsked: boolean;
  forms: { id: string; name: string; questions: number }[];
  anamnesis: 'missing' | 'requested' | 'done';
  report: { id: string; kind: 'WEEKLY' | 'MONTHLY' } | null;
};

/** Quantas linhas aparecem antes de «Ver todos». */
export const TASKS_VISIBLE = 3;

export function coachTasks(i: CoachTasksInput): CoachTask[] {
  if (!i.active) return [];
  const out: CoachTask[] = [];
  if (i.weekPlan) out.push({ kind: 'weekPlan', id: i.weekPlan.id, href: '/coach-plan', thisWeek: i.weekPlan.weekStart <= i.weekPlan.today });
  if (i.photoAsked) out.push({ kind: 'photo', id: 'photo', href: '/weight?new=1' });
  for (const f of i.forms) out.push({ kind: 'form', id: f.id, href: `/forms/${f.id}`, name: f.name, questions: f.questions });
  if (i.anamnesis !== 'done') out.push({ kind: 'anamnesis', id: 'anamnesis', href: '/anamnesis', update: i.anamnesis === 'requested' });
  if (i.report) out.push({ kind: 'report', id: i.report.id, href: `/coach-reports/${i.report.id}`, monthly: i.report.kind === 'MONTHLY' });
  return out;
}
