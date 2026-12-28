import { describe, expect, it } from 'vitest';
import { DEMO_SCRIPT, DEMO_START, DEMO_STEPS, DEMO_WEEKS, demoAtStep, demoLeft, demoReducer, demoStepFor, demoTab } from './landing-demo';

describe('demonstração do modo coach', () => {
  it('o guião completo trata tudo e acaba no Hoje', () => {
    const end = DEMO_SCRIPT.reduce((s, c) => (c.act ? demoReducer(s, c.act) : s), DEMO_START);
    expect(demoLeft(DEMO_START)).toBe(3);
    expect(demoLeft(end)).toBe(0);
    expect(end).toMatchObject({ screen: 'today', swap: 'approved', commentSent: true, programSent: true, replySent: true, weeks: 6 });
  });
  it('os passos do guião seguem a ordem e nenhum falta', () => {
    const steps = DEMO_SCRIPT.map((c) => c.step);
    expect([...steps].sort((a, b) => a - b)).toEqual(steps);
    expect(new Set(steps).size).toBe(DEMO_STEPS.length);
  });
  it('saltar para um passo dá o estado de quem lá chegou', () => {
    expect(demoAtStep(0)).toEqual({ cue: 0, state: DEMO_START });
    const program = demoAtStep(3);
    expect(DEMO_SCRIPT[program.cue]!.step).toBe(3);
    expect(program.state).toMatchObject({ swap: 'approved', commentSent: true, programSent: false });
  });
  it('não envia um texto apagado; sem escrever, vale a sugestão', () => {
    expect(demoReducer({ ...DEMO_START, comment: '  ' }, { type: 'sendComment' }).commentSent).toBe(false);
    expect(demoReducer({ ...DEMO_START, reply: '' }, { type: 'sendReply' }).replySent).toBe(false);
    expect(demoReducer(DEMO_START, { type: 'sendComment' }).commentSent).toBe(true);
  });
  it('uma troca decidida não muda; um programa enviado não volta a abrir a folha', () => {
    const no = demoReducer(DEMO_START, { type: 'swap', approve: false });
    expect(demoReducer(no, { type: 'swap', approve: true }).swap).toBe('rejected');
    const sent = demoReducer(DEMO_START, { type: 'sendProgram' });
    expect(demoReducer(sent, { type: 'sheet', open: true }).sheet).toBe(false);
  });
  it('o separador e o passo seguem o ecrã', () => {
    expect(demoTab('session')).toBe('today');
    expect(demoTab('question')).toBe('messages');
    expect(demoStepFor({ ...DEMO_START, screen: 'program' })).toBe(3);
    expect(DEMO_WEEKS).toContain(DEMO_START.weeks);
  });
});
