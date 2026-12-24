import { describe, expect, it } from 'vitest';
import { mergeThread, threadAccess, threadSetsLine, validThreadExercise } from './session-thread';

const at = (m: number) => new Date(Date.UTC(2026, 11, 22, 14, m));

describe('conversa do treino', () => {
  it('junta comentários e respostas por ordem de hora; ignora respostas de outros comentários', () => {
    const items = mergeThread(
      [
        { id: 'c1', text: 'Boa profundidade', at: at(5), exerciseId: 'Barbell_Squat' },
        { id: 'c2', text: 'Baixa para 95', at: at(32), exerciseId: null },
      ],
      [
        { id: 'r1', text: 'Senti o joelho', at: at(20), commentId: 'c1' },
        { id: 'rx', text: 'outra sessão', at: at(10), commentId: 'zz' },
        { id: 'r0', text: null, at: at(21), commentId: 'c1' },
      ],
    );
    expect(items.map((i) => i.id)).toEqual(['c1', 'r1', 'c2']);
  });

  const link = { id: 'l', coachId: 'coach', studentId: 'aluno', active: true };
  it('o aluno só vê com comentários; escreve com o vínculo ativo', () => {
    expect(threadAccess({ viewerId: 'aluno', ownerId: 'aluno', link, comments: 0 })).toBeNull();
    expect(threadAccess({ viewerId: 'aluno', ownerId: 'aluno', link, comments: 1 })).toEqual({ role: 'student', canWrite: true });
  });
  it('o coach vê vazia para escrever', () => {
    expect(threadAccess({ viewerId: 'coach', ownerId: 'aluno', link, comments: 0 })).toEqual({ role: 'coach', canWrite: true });
  });
  it('outra pessoa não entra (outro aluno, outro coach, coach de outro aluno)', () => {
    expect(threadAccess({ viewerId: 'intruso', ownerId: 'aluno', link, comments: 2 })).toBeNull();
    expect(threadAccess({ viewerId: 'intruso', ownerId: 'aluno', link: { ...link, coachId: 'intruso', studentId: 'outro' }, comments: 2 })).toBeNull();
    expect(threadAccess({ viewerId: 'coach', ownerId: 'aluno', link: null, comments: 2 })).toBeNull();
  });
  it('vínculo terminado: só de leitura para os dois; o aluno continua a ver os comentários dele', () => {
    const ended = { ...link, active: false };
    expect(threadAccess({ viewerId: 'aluno', ownerId: 'aluno', link: ended, comments: 1 })).toEqual({ role: 'student', canWrite: false });
    expect(threadAccess({ viewerId: 'coach', ownerId: 'aluno', link: ended, comments: 1 })).toEqual({ role: 'coach', canWrite: false });
    expect(threadAccess({ viewerId: 'coach', ownerId: 'aluno', link: ended, comments: 0 })).toBeNull();
  });
  it('só aceita exercícios da sessão', () => {
    expect(validThreadExercise('Barbell_Squat', ['Barbell_Squat', 'Leg_Press'])).toBe(true);
    expect(validThreadExercise('Bench', ['Barbell_Squat'])).toBe(false);
    expect(validThreadExercise(null, [])).toBe(true);
  });
});

describe('linha das séries', () => {
  const kg = (g: number) => String(g / 1000);
  it('mesma carga, por série e tempo', () => {
    expect(threadSetsLine([8, 8, 8].map((r) => ({ reps: r, weightGrams: 100000, durationSec: null })), kg)).toBe('8 · 8 · 8 × 100 kg');
    expect(threadSetsLine([{ reps: 8, weightGrams: 100000, durationSec: null }, { reps: 6, weightGrams: 95000, durationSec: null }], kg)).toBe('8 × 100 · 6 × 95');
    expect(threadSetsLine([{ reps: null, weightGrams: null, durationSec: 45 }], kg)).toBe('45 s');
  });
});
