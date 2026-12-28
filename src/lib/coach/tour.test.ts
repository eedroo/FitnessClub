import { describe, expect, it } from 'vitest';
import pt from '../../../messages/pt-PT.json';
import br from '../../../messages/pt-BR.json';
import en from '../../../messages/en.json';
import { COACH_TOURS, COACH_TOUR_STEPS, coachTourFor } from './tour';

describe('guia do modo coach', () => {
  it('abre uma vez em cada separador, a começar pelo Hoje', () => {
    expect(coachTourFor('/coach', [])).toBe('today');
    expect(coachTourFor('/coach/students', [])).toBeNull();
    expect(coachTourFor('/coach/students', ['today'])).toBe('students');
    expect(coachTourFor('/coach/students', ['today', 'students'])).toBeNull();
    expect(coachTourFor('/coach', ['today'])).toBeNull();
  });
  it('não abre nas subpáginas', () => {
    expect(coachTourFor('/coach/students/abc', ['today'])).toBeNull();
    expect(coachTourFor('/coach/todo', [])).toBeNull();
  });
  it('todos os passos têm texto nas três línguas', () => {
    for (const m of [pt, br, en])
      for (const s of COACH_TOURS)
        for (const { key } of COACH_TOUR_STEPS[s]) {
          const step = (m.tour.coach as unknown as Record<string, Record<string, { title: string; text: string }>>)[s]?.[key];
          expect(step?.title && step.text, `${s}.${key}`).toBeTruthy();
        }
  });
});
