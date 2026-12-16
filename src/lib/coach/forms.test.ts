import { describe, expect, it } from 'vitest';
import { BASE_FORM, formSchema, newQuestionId, validateAnswers, type FormQuestion } from './forms';

const q = (over: Partial<FormQuestion> & Pick<FormQuestion, 'id' | 'type'>): FormQuestion => ({ label: 'P', required: false, ...over }) as FormQuestion;

describe('modelo do formulário', () => {
  it('aceita um formulário válido e tira opções de perguntas que não as usam', () => {
    const r = formSchema.safeParse({ name: 'Check-in', questions: [{ id: 'a1', type: 'text', label: 'Como foi?', required: true, options: ['x', 'y'] }] });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.questions[0]!.options).toBeUndefined();
  });
  it('escolha precisa de pelo menos duas opções diferentes', () => {
    expect(formSchema.safeParse({ name: 'F', questions: [{ id: 'a', type: 'single', label: 'P', required: false, options: ['só'] }] }).success).toBe(false);
    expect(formSchema.safeParse({ name: 'F', questions: [{ id: 'a', type: 'multi', label: 'P', required: false, options: ['a', 'a'] }] }).success).toBe(false);
  });
  it('recusa ids repetidos, sem perguntas ou sem nome', () => {
    const p = { id: 'a', type: 'text', label: 'P', required: false };
    expect(formSchema.safeParse({ name: 'F', questions: [p, p] }).success).toBe(false);
    expect(formSchema.safeParse({ name: 'F', questions: [] }).success).toBe(false);
    expect(formSchema.safeParse({ name: ' ', questions: [p] }).success).toBe(false);
  });
});

describe('respostas', () => {
  const qs = [
    q({ id: 't', type: 'text', required: true }),
    q({ id: 'n', type: 'number' }),
    q({ id: 'y', type: 'yesno' }),
    q({ id: 's', type: 'scale' }),
    q({ id: 'o', type: 'single', options: ['a', 'b'] }),
    q({ id: 'm', type: 'multi', options: ['a', 'b', 'c'] }),
  ];
  it('limpa e aceita respostas válidas', () => {
    const r = validateAnswers(qs, { t: ' olá ', n: '72,5', y: true, s: 4, o: 'b', m: ['a', 'c', 'a'] });
    expect(r).toEqual({ ok: true, answers: { t: 'olá', n: 72.5, y: true, s: 4, o: 'b', m: ['a', 'c'] } });
  });
  it('obrigatória em falta e valores fora das opções dão erro', () => {
    const r = validateAnswers(qs, { t: '', s: 9, o: 'z', m: ['x'] });
    expect(r).toEqual({ ok: false, errors: ['t', 's', 'o', 'm'] });
  });
  it('perguntas opcionais vazias ficam a null', () => {
    const r = validateAnswers([q({ id: 'a', type: 'long' })], {});
    expect(r).toEqual({ ok: true, answers: { a: null } });
  });
});

describe('ids e modelo base', () => {
  it('newQuestionId evita os que já existem', () => {
    let i = 0;
    const seq = [0, 0, 0.5];
    expect(newQuestionId(['000000'], () => seq[i++]!)).not.toBe('000000');
  });
  it('o modelo base tem chaves únicas e opções nas perguntas de escolha', () => {
    expect(new Set(BASE_FORM.map((b) => b.key)).size).toBe(BASE_FORM.length);
    for (const b of BASE_FORM) if (b.type === 'single' || b.type === 'multi') expect(b.options!.length).toBeGreaterThanOrEqual(2);
  });
});

describe('modelo base nas três línguas', () => {
  it('cada pergunta e opção tem texto em pt-PT, pt-BR e en', async () => {
    for (const loc of ['pt-PT', 'pt-BR', 'en']) {
      const m = (await import(`../../../messages/${loc}.json`)).default as { coach: { forms: { base: Record<string, { label: string; options?: Record<string, string> }> } } };
      for (const b of BASE_FORM) {
        expect(m.coach.forms.base[b.key]?.label, `${loc} ${b.key}`).toBeTruthy();
        for (const o of b.options ?? []) expect(m.coach.forms.base[b.key]?.options?.[o], `${loc} ${b.key}.${o}`).toBeTruthy();
      }
    }
  });
});
