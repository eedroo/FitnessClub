import { describe, expect, it } from 'vitest';
import { EMPTY_PROFILE } from '@/lib/fitness/profile';
import { briefSchema, profileWithBrief, suggestBrief, suggestSplit } from './brief';
import { deltHead, volumeBand, weeklySetsByMuscle } from '@/lib/fitness/volume';

describe('suggestSplit', () => {
  it('escolhe pela frequência e pelo nível', () => {
    expect(suggestSplit(2, 'INTERMEDIATE').split).toBe('full_body');
    expect(suggestSplit(4, 'INTERMEDIATE').split).toBe('upper_lower');
    expect(suggestSplit(5, 'BEGINNER').split).toBe('upper_lower');
    expect(suggestSplit(6, 'ADVANCED').split).toBe('ppl');
  });
});

describe('suggestBrief', () => {
  it('usa a anamnese quando há dados', () => {
    const s = suggestBrief({ ...EMPTY_PROFILE, goals: ['hypertrophy'], trainingDays: [1, 3, 5, 6], sessionMinutes: 45, focusMuscles: ['chest'] });
    expect(s.brief).toMatchObject({ split: 'upper_lower', daysPerWeek: 4, sessionMinutes: 45, emphasis: 'hypertrophy', focusMuscles: ['chest'] });
    expect(s.why.days.key).toBe('fromAnamnesis');
  });
  it('sem dados: 3 dias, corpo inteiro, 60 minutos, geral', () => {
    const s = suggestBrief(EMPTY_PROFILE);
    expect(s.brief).toMatchObject({ split: 'full_body', daysPerWeek: 3, sessionMinutes: 60, emphasis: 'general' });
    expect(s.why.days.key).toBe('noDays');
  });
});

describe('briefSchema e profileWithBrief', () => {
  it('tira músculos desconhecidos e aplica o briefing ao perfil', () => {
    const b = briefSchema.parse({ split: 'ppl', daysPerWeek: 5, sessionMinutes: 60, emphasis: 'strength', focusMuscles: ['chest', 'nope'] });
    expect(b.focusMuscles).toEqual(['chest']);
    const p = profileWithBrief({ ...EMPTY_PROFILE, trainingDays: [1, 3, 5] }, b);
    expect(p.trainingDays).toEqual([]);
    expect(p.daysPerWeek).toBe(5);
  });
});

describe('weeklySetsByMuscle', () => {
  it('primário conta inteiro, secundário meio', () => {
    const v = weeklySetsByMuscle([
      { sets: 4, primary: ['chest'], secondary: ['triceps', 'shoulders'], name: 'Barbell_Bench_Press' },
      { sets: 3, primary: ['triceps'], secondary: [] },
      { sets: null, primary: ['biceps'], secondary: [] },
    ]).sets;
    expect(v.chest).toBe(4);
    expect(v.triceps).toBe(5);
    expect(v['front-delts']).toBe(2);
    expect(v.biceps).toBe(0);
    expect([volumeBand(0), volumeBand(6), volumeBand(12), volumeBand(24)]).toEqual(['none', 'low', 'good', 'high']);
  });
  it('ombros e abdominais contam uma vez (sem dobrar em anterior/posterior ou oblíquos)', () => {
    const v = weeklySetsByMuscle([{ sets: 3, primary: ['shoulders', 'abdominals'], secondary: ['lats', 'middle back'] }]).sets;
    // Sem nome, puxa com dorsais: deltoide posterior, uma vez só.
    expect(v['rear-delts']).toBe(3);
    expect(v['front-delts'] + v['side-delts']).toBe(0);
    expect(v.abs).toBe(3);
    expect(v['upper-back']).toBe(1.5);
  });
  it('mais treinos do que dias por semana: cada treino vale a fração da semana', () => {
    const items = ['a', 'b', 'c', 'd', 'e', 'f'].map((w) => ({ sets: 4, primary: ['chest'], secondary: [], workoutId: w }));
    const v = weeklySetsByMuscle(items, 4);
    expect(v.factor).toBeCloseTo(4 / 6);
    expect(v.sets.chest).toBe(16);
    expect(weeklySetsByMuscle(items, 6).sets.chest).toBe(24);
    expect(weeklySetsByMuscle(items, null).sets.chest).toBe(24);
  });
});

describe('deltHead (R60)', () => {
  it('separa o deltoide pelo exercício', () => {
    expect(deltHead('Seated_Dumbbell_Press', ['shoulders'], ['triceps'])).toBe('front-delts');
    expect(deltHead('Front_Plate_Raise', ['shoulders'], [])).toBe('front-delts');
    expect(deltHead('Side_Lateral_Raise', ['shoulders'], [])).toBe('side-delts');
    expect(deltHead('Upright_Barbell_Row', ['shoulders'], ['traps'])).toBe('side-delts');
    expect(deltHead('Face_Pull', ['shoulders'], ['middle back'])).toBe('rear-delts');
    expect(deltHead('Reverse_Machine_Flyes', ['shoulders'], [])).toBe('rear-delts');
    expect(deltHead('Seated_Cable_Rows', ['middle back'], ['shoulders'])).toBe('rear-delts');
    expect(deltHead('Barbell_Bench_Press_-_Medium_Grip', ['chest'], ['shoulders'])).toBe('front-delts');
    // Exercício próprio com nome em português: «elevação lateral».
    expect(deltHead('cx1 Elevação lateral na polia', ['shoulders'], [])).toBe('side-delts');
    expect(deltHead('cx2 Crucifixo inverso', ['shoulders'], [])).toBe('rear-delts');
    expect(deltHead('cx3 Desenvolvimento com halteres', ['shoulders'], [])).toBe('front-delts');
  });

  it('um supino e uma elevação lateral já não somam no mesmo «Ombros»', () => {
    const v = weeklySetsByMuscle([
      { sets: 4, primary: ['chest'], secondary: ['shoulders'], name: 'Dumbbell_Bench_Press' },
      { sets: 3, primary: ['shoulders'], secondary: [], name: 'Side_Lateral_Raise' },
      { sets: 3, primary: ['shoulders'], secondary: [], name: 'Reverse_Flyes' },
    ]).sets;
    expect([v['front-delts'], v['side-delts'], v['rear-delts']]).toEqual([2, 3, 3]);
  });
});
