import { describe, expect, it } from 'vitest';
import { filePart, weekDots } from './student-file';

describe('ficha do aluno em quatro partes (R58)', () => {
  it('endereços antigos levam à parte certa', () => {
    expect(['overview', 'workouts', 'volume', 'body', 'strength'].map(filePart)).toEqual(['summary', 'workouts', 'workouts', 'body', 'body']);
  });
  it('partes novas, vazio e desconhecido', () => {
    expect(filePart('records')).toBe('records');
    expect(filePart(undefined)).toBe('summary');
    expect(filePart('xpto')).toBe('summary');
  });
});

describe('semana em sete pontos (R58)', () => {
  it('domingo a sábado: treinou, planeado e descanso', () => {
    // 2026-12-24 é quinta-feira; semana de 20 (domingo) a 26 (sábado).
    const dots = weekDots('2026-12-24', [1, 3, 5], ['2026-12-21', '2026-12-22']);
    expect(dots.map((d) => d.state)).toEqual(['rest', 'done', 'done', 'planned', 'rest', 'planned', 'rest']);
    expect(dots.find((d) => d.today)?.date).toBe('2026-12-24');
    expect(dots[0]!.date).toBe('2026-12-20');
  });
});
