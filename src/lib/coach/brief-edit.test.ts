import { describe, expect, it } from 'vitest';
import { suggestBrief } from './brief';
import { EMPTY_PROFILE } from '@/lib/fitness/profile';
import { briefDirty, changedFields, generateBlock, minuteOptions, splitPreview, toggleFocus, withDays } from './brief-edit';

const base = suggestBrief({ ...EMPTY_PROFILE, level: 'INTERMEDIATE', daysPerWeek: 4, sessionMinutes: 50, goals: ['hypertrophy'], focusMuscles: ['gluteal', 'front-deltoids'] });

describe('changedFields', () => {
  it('nada mudado na sugestão; cada resposta diferente fica marcada', () => {
    expect(changedFields(base.brief, base, 'INTERMEDIATE')).toEqual([]);
    expect(briefDirty(base.brief, base, 'INTERMEDIATE')).toBe(false);
    const b = { ...base.brief, split: 'ppl' as const, sessionMinutes: 60, focusMuscles: ['front-deltoids', 'gluteal'] as typeof base.brief.focusMuscles };
    expect(changedFields(b, base, 'INTERMEDIATE')).toEqual(['split', 'minutes']);
    expect(briefDirty({ ...base.brief, notes: 'core no fim' }, base, 'INTERMEDIATE')).toBe(true);
  });
});

describe('a divisão acompanha os treinos', () => {
  it('sem escolha do coach, a divisão muda com os treinos e não conta como mudada', () => {
    expect(base.brief.split).toBe('upper_lower');
    expect(splitPreview(base.brief, base, 5, 'INTERMEDIATE')).toEqual({ kind: 'follows', suggested: 'ppl' });
    const b = withDays(base.brief, base, 5, 'INTERMEDIATE');
    expect(b.split).toBe('ppl');
    expect(changedFields(b, base, 'INTERMEDIATE')).toEqual(['days']);
    expect(withDays(base.brief, base, 2, 'INTERMEDIATE').split).toBe('full_body');
    expect(splitPreview(base.brief, base, 4, 'INTERMEDIATE')).toEqual({ kind: 'none' });
  });
  it('com a divisão escolhida, a escolha fica e só muda a sugestão', () => {
    const chosen = { ...base.brief, split: 'body_part' as const };
    expect(splitPreview(chosen, base, 5, 'INTERMEDIATE')).toEqual({ kind: 'kept', suggested: 'ppl' });
    const b = withDays(chosen, base, 5, 'INTERMEDIATE');
    expect(b.split).toBe('body_part');
    expect(changedFields(b, base, 'INTERMEDIATE')).toEqual(['split', 'days']);
  });
  it('iniciante com 5 treinos fica em superior/inferior', () => {
    expect(withDays(base.brief, base, 5, 'BEGINNER').split).toBe('upper_lower');
  });
});

describe('minutos e músculos', () => {
  it('o valor da anamnese entra nas opções só quando falta', () => {
    expect(minuteOptions(50)).toEqual([30, 45, 50, 60, 75, 90]);
    expect(minuteOptions(60)).toEqual([30, 45, 60, 75, 90]);
  });
  it('até 5; ao 6.º diz que é o máximo', () => {
    const five = ['a', 'b', 'c', 'd', 'e'];
    expect(toggleFocus(five, 'f')).toEqual({ list: five, full: true });
    expect(toggleFocus(five, 'a')).toEqual({ list: ['b', 'c', 'd', 'e'], full: false });
    expect(toggleFocus(['a'], 'b')).toEqual({ list: ['a', 'b'], full: false });
  });
});

describe('generateBlock', () => {
  it('motivos do botão desligado, por ordem', () => {
    expect(generateBlock({ available: true, quotaAllowed: true, pending: 0 })).toBeNull();
    expect(generateBlock({ available: false, quotaAllowed: false, pending: 1 })).toBe('pending');
    expect(generateBlock({ available: false, quotaAllowed: false, pending: 0 })).toBe('noAi');
    expect(generateBlock({ available: true, quotaAllowed: false, pending: 0 })).toBe('quota');
  });
});
