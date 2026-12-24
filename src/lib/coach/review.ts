/**
 * R54 — Prazo de revisão do programa (puro, testado). O coach escolhe ao enviar 2, 4, 6, 8 ou 12 semanas (ou sem prazo;
 * 4 por defeito), contadas do dia do envio no fuso do aluno. No dia (ou depois), o coach vê «Rever o programa de …» e
 * recebe um aviso, uma só vez por prazo. O aluno só vê «Revisão a {data}» enquanto a data não passou.
 */
import { addDays, type DateISO } from '@/lib/dates';

export const REVIEW_WEEKS = [2, 4, 6, 8, 12] as const;
export type ReviewWeeks = (typeof REVIEW_WEEKS)[number];
export const REVIEW_DEFAULT: ReviewWeeks = 4;

export function isReviewWeeks(n: unknown): n is ReviewWeeks {
  return typeof n === 'number' && (REVIEW_WEEKS as readonly number[]).includes(n);
}

/** Dia da revisão: o dia do envio (no fuso do aluno) mais N semanas; sem semanas, sem prazo. */
export function reviewDate(sentDay: DateISO, weeks: ReviewWeeks | null): DateISO | null {
  return weeks == null ? null : addDays(sentDay, weeks * 7);
}

/** Para o coach: o prazo chegou (no dia local do aluno). */
export function reviewDue(reviewAt: DateISO | null, studentToday: DateISO): boolean {
  return reviewAt != null && reviewAt <= studentToday;
}

/** Para o aluno: só enquanto a data não passou (no próprio dia ainda aparece); um prazo passado nunca aparece atrasado. */
export function studentReviewDate(reviewAt: DateISO | null, studentToday: DateISO): DateISO | null {
  return reviewAt != null && reviewAt >= studentToday ? reviewAt : null;
}

/** Um aviso por prazo: com o prazo a chegar, ainda sem aviso, programa enviado e por arquivar, vínculo ativo. */
export function shouldNotifyReview(p: { reviewAt: DateISO | null; notified: boolean; archived: boolean; draft: boolean; linkActive: boolean; studentToday: DateISO }): boolean {
  return !p.notified && !p.archived && !p.draft && p.linkActive && reviewDue(p.reviewAt, p.studentToday);
}
