import { describe, expect, it } from 'vitest';
import { todayWorkouts, type TodaySession, type TodayStudent } from './today';

const st = (id: string, o: Partial<TodayStudent> = {}): TodayStudent => ({ studentId: id, linkId: `l-${id}`, name: id, avatarUrl: null, today: '2026-12-24', plannedToday: false, trainedToday: false, remindedToday: false, muted: false, ...o });
const se = (id: string, userId: string, date: string, comments = 0): TodaySession => ({ id, userId, date: date as TodaySession['date'], durationSec: 3120, workout: 'Pernas', comments });

describe('treinos de hoje do coach (R57)', () => {
  it('feito por comentar, comentado e planeado por fazer, com «2 de 3 feitos»', () => {
    const r = todayWorkouts(
      [st('ana', { plannedToday: true, trainedToday: true }), st('rui', { plannedToday: true, trainedToday: true }), st('ines', { plannedToday: true })],
      [se('s1', 'ana', '2026-12-24', 1), se('s2', 'rui', '2026-12-24')],
      new Map([['ines', 'Costas e bíceps']]),
    );
    expect(r.total).toBe(3);
    expect(r.done).toBe(2);
    expect(r.items.map((i) => (i.kind === 'done' ? `${i.name}:${i.commented ? 'c' : 'p'}` : `${i.name}:${i.workout}`))).toEqual(['rui:p', 'ana:c', 'ines:Costas e bíceps']);
    expect(r.items[0]).toMatchObject({ minutes: 52 });
  });

  it('quem treinou sem estar planeado também conta e aparece', () => {
    const r = todayWorkouts([st('tiago', { trainedToday: true })], [se('s3', 'tiago', '2026-12-24')], new Map());
    expect(r).toMatchObject({ total: 1, done: 1 });
    expect(r.items[0]).toMatchObject({ kind: 'done', planned: false });
  });

  it('treinos de ontem e anteontem por comentar aparecem no fim; comentados ou mais antigos não', () => {
    const r = todayWorkouts([st('bea')], [se('a', 'bea', '2026-12-23'), se('b', 'bea', '2026-12-22'), se('c', 'bea', '2026-12-23', 2), se('d', 'bea', '2026-12-21')], new Map());
    expect(r.items.map((i) => (i.kind === 'done' ? `${i.sessionId}:${i.daysAgo}` : ''))).toEqual(['a:1', 'b:2']);
    expect(r.total).toBe(0);
  });

  it('Lembrar: já lembrado hoje ou lembretes silenciados', () => {
    const r = todayWorkouts([st('a', { plannedToday: true, remindedToday: true }), st('b', { plannedToday: true, muted: true })], [], new Map());
    expect(r.items.map((i) => (i.kind === 'planned' ? i.remind : ''))).toEqual(['sent', 'muted']);
  });
});
