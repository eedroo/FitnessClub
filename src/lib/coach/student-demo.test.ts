import { describe, expect, it } from 'vitest';
import { scriptAtStep } from './demo-script';
import { STUDENT_SCRIPT, STUDENT_START, STUDENT_STEPS, studentReducer, studentStepFor, studentTab } from './student-demo';

describe('demonstração do aluno', () => {
  it('só termina o treino com as três séries feitas', () => {
    const s = studentReducer({ ...STUDENT_START, screen: 'session', sets: 2 }, { type: 'finish' });
    expect(s.finished).toBe(false);
    expect(studentReducer(studentReducer(s, { type: 'set' }), { type: 'finish' })).toMatchObject({ finished: true, screen: 'done' });
    expect(studentReducer({ ...STUDENT_START, sets: 3 }, { type: 'set' }).sets).toBe(3);
  });
  it('não envia uma dúvida vazia; sem escrever, envia a sugestão', () => {
    expect(studentReducer({ ...STUDENT_START, question: '  ' }, { type: 'ask' }).asked).toBe(false);
    expect(studentReducer(STUDENT_START, { type: 'ask' }).asked).toBe(true);
  });
  it('o guião passa por todos os passos por ordem e acaba com tudo feito', () => {
    expect([...new Set(STUDENT_SCRIPT.map((c) => c.step))]).toEqual(STUDENT_STEPS.map((_, i) => i));
    const end = STUDENT_SCRIPT.reduce((s, c) => (c.act ? studentReducer(s, c.act) : s), STUDENT_START);
    expect(end).toMatchObject({ screen: 'me', sets: 3, finished: true, asked: true });
  });
  it('saltar para um passo deixa o telemóvel no estado certo', () => {
    expect(scriptAtStep(STUDENT_SCRIPT, studentReducer, STUDENT_START, 3).state).toMatchObject({ screen: 'done', finished: true, asked: false });
    expect(studentTab('question')).toBe('today');
    expect(studentStepFor({ ...STUDENT_START, screen: 'me' })).toBe(4);
  });
});
