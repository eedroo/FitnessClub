/**
 * R63 — Programas do coach (puro, testado): as três partes (`?view=`), a ordem de «Com os alunos», o estado do prazo
 * de cada programa enviado, o limite de modelos no plano grátis e quando um modelo se pode usar. As regras de
 * rascunho e de prazo são as do «Por tratar» (`todo.ts` / `review.ts`), para os dois nunca dizerem coisas diferentes.
 */
import type { DateISO } from '@/lib/dates';
import { reviewDue } from './review';

export const PROGRAM_VIEWS = ['students', 'library', 'forms'] as const;
export type ProgramsView = (typeof PROGRAM_VIEWS)[number];

/** Parte aberta pelo endereço; o que não se conhece abre «Dos alunos». */
export function programsView(v?: string): ProgramsView {
  return (PROGRAM_VIEWS as readonly string[]).includes(v ?? '') ? (v as ProgramsView) : 'students';
}

/** Quantos programas de «Com os alunos» se veem antes de «Ver os N». */
export const WITH_STUDENTS_VISIBLE = 4;

export type ReviewState = { key: 'none' } | { key: 'today' } | { key: 'late'; date: DateISO } | { key: 'on'; date: DateISO };

/** Prazo de um programa enviado, no dia do aluno: sem prazo, hoje, em atraso (só o coach vê) ou numa data. */
export function reviewState(reviewAt: DateISO | null, studentToday: DateISO): ReviewState {
  if (!reviewAt) return { key: 'none' };
  if (reviewAt === studentToday) return { key: 'today' };
  if (reviewDue(reviewAt, studentToday)) return { key: 'late', date: reviewAt };
  return { key: 'on', date: reviewAt };
}

/** «Com os alunos»: os prazos vencidos e mais próximos primeiro; sem prazo, no fim (os mais recentes primeiro). */
export function sortWithStudents<T extends { reviewAt: DateISO | null; sentAt: Date | null; name: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    if (a.reviewAt && b.reviewAt && a.reviewAt !== b.reviewAt) return a.reviewAt < b.reviewAt ? -1 : 1;
    if (!!a.reviewAt !== !!b.reviewAt) return a.reviewAt ? -1 : 1;
    const t = (b.sentAt?.getTime() ?? 0) - (a.sentAt?.getTime() ?? 0);
    return t || a.name.localeCompare(b.name);
  });
}

/** Modelos no plano grátis: «Usados 1 de 2» e, no limite, o aviso em vez de «Novo modelo». Pago: sem contagem. */
export function libraryUsage(used: number, max: number | null): { counted: boolean; full: boolean } {
  return { counted: max !== null, full: max !== null && used >= max };
}

/** Um modelo só se usa com pelo menos um treino com exercícios (senão o rascunho do aluno nascia vazio). */
export function canUseTemplate(m: { workouts: number; exercises: number }): boolean {
  return m.workouts > 0 && m.exercises > 0;
}

export type PreparingItem =
  | { kind: 'wants'; studentId: string; linkId: string }
  | { kind: 'draft'; studentId: string; linkId: string; programId: string; name: string; workouts: number }
  | { kind: 'ai'; studentId: string; linkId: string; queued: boolean; since: Date };

/**
 * «A preparar», por esta ordem: quem pediu programa e ainda não tem (nem rascunho nem enviado nem a IA a preparar),
 * os rascunhos por enviar e os pedidos à IA em curso ou em fila.
 */
export function preparing(i: {
  wants: { studentId: string; linkId: string }[];
  drafts: { studentId: string; linkId: string; programId: string; name: string; workouts: number }[];
  sentLinks: string[];
  ai: { studentId: string; linkId: string; queued: boolean; since: Date }[];
}): PreparingItem[] {
  const busy = new Set([...i.drafts.map((d) => d.linkId), ...i.sentLinks, ...i.ai.map((a) => a.linkId)]);
  return [
    ...i.wants.filter((w) => !busy.has(w.linkId)).map((w) => ({ kind: 'wants' as const, ...w })),
    ...i.drafts.map((d) => ({ kind: 'draft' as const, ...d })),
    ...i.ai.map((a) => ({ kind: 'ai' as const, ...a })),
  ];
}

/** Pesquisa de alunos nas folhas (sem acentos nem maiúsculas). */
export function foldName(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}
