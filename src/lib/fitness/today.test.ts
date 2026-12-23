import { describe, expect, it } from 'vitest';
import { todayInTz } from '@/lib/dates';
import { exerciseDelta, groupRecovery, pickProgram, rotation, todayPlan, workoutGroups, type PlanProgram } from './today';

// Semana de 20 a 26 de dezembro de 2026: domingo 20, segunda 21, terça 22, quarta 23…
const MON = '2026-12-21';
const TUE = '2026-12-22';
const WED = '2026-12-23';
const MWF = [1, 3, 5];
const prog = (id: string, o: Partial<PlanProgram> = {}): PlanProgram => ({ id, coachLinkId: null, sentAt: null, createdAt: new Date('2026-01-01'), workouts: [{ id: `${id}-A` }, { id: `${id}-B` }, { id: `${id}-C` }], ...o });
const ABC = prog('p');
const base = { program: ABC, lastWorkoutId: 'p-A', plannedDays: MWF, activeSession: false, trainedToday: false };

describe('pickProgram', () => {
  const own = prog('own', { createdAt: new Date('2026-03-01') });
  const older = prog('older', { createdAt: new Date('2026-02-01') });
  const sent1 = prog('c1', { coachLinkId: 'L', sentAt: new Date('2026-04-01') });
  const sent2 = prog('c2', { coachLinkId: 'L', sentAt: new Date('2026-05-01') });
  it('com coach ativo: o último que ele enviou', () => {
    expect(pickProgram({ programs: [own, sent1, sent2], activeLinkId: 'L', lastSessionProgramId: 'own' })?.id).toBe('c2');
  });
  it('coach que ainda não enviou: vale a regra sem coach', () => {
    expect(pickProgram({ programs: [own, older], activeLinkId: 'L', lastSessionProgramId: 'older' })?.id).toBe('older');
  });
  it('sem coach: o do último treino feito; nunca treinou: o mais recente', () => {
    expect(pickProgram({ programs: [own, older], activeLinkId: null, lastSessionProgramId: 'older' })?.id).toBe('older');
    expect(pickProgram({ programs: [older, own], activeLinkId: null, lastSessionProgramId: null })?.id).toBe('own');
  });
  it('ignora programas sem treinos', () => {
    expect(pickProgram({ programs: [prog('empty', { workouts: [], createdAt: new Date('2026-09-01') }), own], activeLinkId: null, lastSessionProgramId: null })?.id).toBe('own');
    expect(pickProgram({ programs: [], activeLinkId: null, lastSessionProgramId: null })).toBeNull();
  });
});

describe('todayPlan: as seis situações', () => {
  it('sessão em curso vem primeiro (mesmo depois de já ter treinado)', () => {
    expect(todayPlan({ ...base, today: WED, activeSession: true, trainedToday: true }).state).toBe('in-progress');
  });
  it('já treinou hoje: depois do treino, com o próximo da rotação e o dia dele', () => {
    const p = todayPlan({ ...base, today: WED, lastWorkoutId: 'p-B', trainedToday: true });
    expect(p).toEqual({ state: 'done', workoutId: 'p-C', nextDate: '2026-12-25' });
  });
  it('há treino hoje: o seguinte ao último feito', () => {
    expect(todayPlan({ ...base, today: WED })).toEqual({ state: 'planned', workoutId: 'p-B', nextDate: '2026-12-25' });
  });
  it('dia de descanso: o próximo treino e o dia dele', () => {
    expect(todayPlan({ ...base, today: TUE })).toEqual({ state: 'rest', workoutId: 'p-B', nextDate: WED });
  });
  it('sem dias definidos: o próximo da rotação, sem data', () => {
    expect(todayPlan({ ...base, today: TUE, plannedDays: [] })).toEqual({ state: 'no-days', workoutId: 'p-B', nextDate: null });
  });
  it('sem programa', () => {
    expect(todayPlan({ ...base, today: WED, program: null, lastWorkoutId: null }).state).toBe('no-program');
    expect(todayPlan({ ...base, today: WED, program: { workouts: [] } }).state).toBe('no-program');
  });
  it('nunca treinou: começa no primeiro treino', () => {
    expect(todayPlan({ ...base, today: WED, lastWorkoutId: null }).workoutId).toBe('p-A');
  });
  it('dias da semana respondidos ao coach valem mesmo sem dias habituais', () => {
    const weekPlans = [{ weekStart: '2026-12-20', days: [2], answeredAt: new Date() }];
    expect(todayPlan({ ...base, today: TUE, plannedDays: [], weekPlans }).state).toBe('planned');
  });
});

describe('treinar fora do plano', () => {
  it('treinou na terça (não planeada): quarta continua planeada, com o treino seguinte', () => {
    // Segunda fez A; terça fez B fora do plano.
    expect(todayPlan({ ...base, today: TUE, lastWorkoutId: 'p-B', trainedToday: true }).state).toBe('done');
    expect(todayPlan({ ...base, today: WED, lastWorkoutId: 'p-B' })).toEqual({ state: 'planned', workoutId: 'p-C', nextDate: '2026-12-25' });
  });
});

describe('atleta e coach veem o mesmo treino', () => {
  // O coach usa `rotation` com os dias habituais e o plano da semana (área do coach); o atleta usa `todayPlan`.
  const cases = [
    { today: MON, lastWorkoutId: null, trainedToday: false },
    { today: WED, lastWorkoutId: 'p-A', trainedToday: false },
    { today: WED, lastWorkoutId: 'p-B', trainedToday: true },
    { today: TUE, lastWorkoutId: 'p-C', trainedToday: false },
  ];
  for (const c of cases) {
    it(`${c.today}, último ${c.lastWorkoutId ?? '—'}${c.trainedToday ? ', já treinou' : ''}`, () => {
      const athlete = todayPlan({ ...base, ...c });
      const coach = rotation({ today: c.today, order: ABC.workouts.map((w) => w.id), lastWorkoutId: c.lastWorkoutId, plannedDays: MWF, trainedToday: c.trainedToday });
      if (athlete.state === 'planned') expect(coach.today).toBe(athlete.workoutId);
      else {
        expect(coach.today).toBeNull();
        // Próximo dia planeado: o coach mostra o mesmo treino que o cartão do atleta.
        expect(coach.upcoming[0]).toMatchObject({ date: athlete.nextDate, workoutId: athlete.workoutId });
      }
    });
  }
});

describe('fuso horário', () => {
  it('«hoje» é o dia da pessoa: 23h30 de terça em São Paulo já é quarta em UTC', () => {
    const at = new Date('2026-12-23T02:30:00Z');
    expect(todayInTz('UTC', at)).toBe(WED);
    const today = todayInTz('America/Sao_Paulo', at);
    expect(today).toBe(TUE);
    // Terça não é dia planeado (seg/qua/sex): ainda é descanso para ela, não treino de quarta.
    expect(todayPlan({ ...base, today }).state).toBe('rest');
    expect(todayPlan({ ...base, today: todayInTz('Europe/Lisbon', at) }).state).toBe('planned');
  });
});

describe('recuperação por grupo', () => {
  it('grupos do treino pela ordem, até 3', () => {
    expect(workoutGroups([{ primaryMuscles: ['quadriceps'] }, { primaryMuscles: ['hamstrings', 'glutes'] }, { primaryMuscles: ['calves', 'chest'] }])).toEqual(['legs', 'glutes', 'chest']);
  });
  it('horas desde a última série e o nível (< 48 h, 48–72 h, depois ou nunca)', () => {
    const now = new Date('2026-12-23T12:00:00Z');
    const h = (n: number) => new Date(now.getTime() - n * 3_600_000);
    const r = groupRecovery(['legs', 'chest', 'back', 'arms'], [
      { completedAt: h(30), primaryMuscles: ['quadriceps'] },
      { completedAt: h(60), primaryMuscles: ['chest'] },
      { completedAt: h(90), primaryMuscles: ['lats'] },
    ], now);
    expect(r).toEqual([
      { group: 'legs', hours: 30, level: 'just' },
      { group: 'chest', hours: 60, level: 'mid' },
      { group: 'back', hours: 90, level: 'rested' },
      { group: 'arms', hours: null, level: 'rested' },
    ]);
  });
});

describe('exerciseDelta', () => {
  const s = (reps: number | null, kg: number | null, sec: number | null = null) => ({ reps, weightGrams: kg == null ? null : kg * 1000, durationSec: sec });
  it('sem última vez: novo', () => expect(exerciseDelta([s(8, 100)], null)).toEqual({ kind: 'new' }));
  it('carga máxima subiu ou desceu', () => {
    expect(exerciseDelta([s(8, 102.5)], [s(8, 100)])).toEqual({ kind: 'weight', delta: 2500 });
    expect(exerciseDelta([s(8, 95)], [s(8, 100)])).toEqual({ kind: 'weight', delta: -5000 });
  });
  it('mesma carga: repetições a essa carga', () => {
    expect(exerciseDelta([s(12, 160), s(11, 160), s(11, 160)], [s(12, 160), s(11, 160), s(10, 160)])).toEqual({ kind: 'reps', delta: 1 });
    expect(exerciseDelta([s(10, 45), s(10, 45)], [s(10, 45), s(10, 45)])).toEqual({ kind: 'same' });
  });
  it('por tempo e peso do corpo', () => {
    expect(exerciseDelta([s(null, null, 60)], [s(null, null, 45)])).toEqual({ kind: 'time', delta: 15 });
    expect(exerciseDelta([s(15, null)], [s(12, null)])).toEqual({ kind: 'reps', delta: 3 });
  });
});
