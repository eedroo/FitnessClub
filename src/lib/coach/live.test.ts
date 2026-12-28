import { describe, expect, it } from 'vitest';
import { LIVE_WINDOW_MS, liveSession, sessionExerciseOrder } from './live';

const now = new Date('2026-12-28T18:00:00Z');
const ago = (ms: number) => new Date(now.getTime() - ms);

describe('liveSession', () => {
  it('sessão por terminar de um treino do programa, há menos de 4 horas', () => {
    const s = { workoutId: 'w1', startedAt: ago(20 * 60 * 1000), endedAt: null };
    expect(liveSession([s], ['w1', 'w2'], now)).toBe(s);
  });
  it('não conta: terminada, de outro treino, treino livre ou com 4 horas ou mais', () => {
    expect(liveSession([{ workoutId: 'w1', startedAt: ago(60_000), endedAt: now }], ['w1'], now)).toBeNull();
    expect(liveSession([{ workoutId: 'w9', startedAt: ago(60_000), endedAt: null }], ['w1'], now)).toBeNull();
    expect(liveSession([{ workoutId: null, startedAt: ago(60_000), endedAt: null }], ['w1'], now)).toBeNull();
    expect(liveSession([{ workoutId: 'w1', startedAt: ago(LIVE_WINDOW_MS), endedAt: null }], ['w1'], now)).toBeNull();
  });
});

describe('séries já feitas nunca se perdem', () => {
  it('retirar um exercício do treino a meio: as séries dele continuam na sessão', () => {
    const sets = ['supino', 'supino', 'remada'];
    const before = sessionExerciseOrder(['supino', 'remada', 'agachamento'], [], sets);
    const after = sessionExerciseOrder(['remada', 'agachamento'], [], sets); // o coach retirou o supino
    expect(before).toEqual(['supino', 'remada', 'agachamento']);
    expect(after).toContain('supino');
    for (const ex of sets) expect(after).toContain(ex);
  });
  it('trocar um exercício: o novo entra no lugar e o antigo fica com as suas séries', () => {
    const after = sessionExerciseOrder(['supino-halteres', 'remada'], ['prancha'], ['supino', 'supino']);
    expect(after).toEqual(['supino-halteres', 'remada', 'prancha', 'supino']);
  });
});

describe('as séries não dependem do item do treino', () => {
  it('SessionSet liga-se à sessão e ao exercício, nunca ao item (apagar o item não apaga séries)', async () => {
    const { readFileSync } = await import('node:fs');
    const schema = readFileSync(new URL('../../../prisma/schema.prisma', import.meta.url), 'utf8');
    const model = schema.slice(schema.indexOf('model SessionSet {'), schema.indexOf('}', schema.indexOf('model SessionSet {')));
    expect(model).toContain('exerciseId');
    expect(model).not.toMatch(/WorkoutItem|itemId/);
  });
});
