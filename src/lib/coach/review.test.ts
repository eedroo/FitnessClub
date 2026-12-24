import { describe, expect, it } from 'vitest';
import { REVIEW_DEFAULT, isReviewWeeks, reviewDate, reviewDue, shouldNotifyReview, studentReviewDate } from './review';

describe('prazo de revisão', () => {
  it('2/4/6/8/12 semanas ou sem prazo; 4 por defeito', () => {
    expect(REVIEW_DEFAULT).toBe(4);
    expect([2, 4, 6, 8, 12].every(isReviewWeeks)).toBe(true);
    expect(isReviewWeeks(3)).toBe(false);
    expect(isReviewWeeks('4')).toBe(false);
  });
  it('conta do dia do envio (dia local do aluno), atravessando meses e anos', () => {
    expect(reviewDate('2026-12-24', 4)).toBe('2027-01-21');
    expect(reviewDate('2026-02-20', 2)).toBe('2026-03-06');
    expect(reviewDate('2026-12-24', null)).toBeNull();
  });
  it('o coach vê no dia e depois', () => {
    expect(reviewDue('2027-01-21', '2027-01-20')).toBe(false);
    expect(reviewDue('2027-01-21', '2027-01-21')).toBe(true);
    expect(reviewDue('2027-01-21', '2027-02-01')).toBe(true);
    expect(reviewDue(null, '2027-02-01')).toBe(false);
  });
  it('o aluno vê só enquanto a data não passou (nunca «atrasado»)', () => {
    expect(studentReviewDate('2027-01-21', '2027-01-20')).toBe('2027-01-21');
    expect(studentReviewDate('2027-01-21', '2027-01-21')).toBe('2027-01-21');
    expect(studentReviewDate('2027-01-21', '2027-01-22')).toBeNull();
    expect(studentReviewDate(null, '2027-01-22')).toBeNull();
  });
  it('um aviso por prazo; nenhum se arquivado, rascunho ou sem vínculo', () => {
    const base = { reviewAt: '2027-01-21' as const, notified: false, archived: false, draft: false, linkActive: true, studentToday: '2027-01-21' as const };
    expect(shouldNotifyReview(base)).toBe(true);
    expect(shouldNotifyReview({ ...base, notified: true })).toBe(false);
    expect(shouldNotifyReview({ ...base, archived: true })).toBe(false);
    expect(shouldNotifyReview({ ...base, draft: true })).toBe(false);
    expect(shouldNotifyReview({ ...base, linkActive: false })).toBe(false);
    expect(shouldNotifyReview({ ...base, studentToday: '2027-01-20' })).toBe(false);
  });
});
