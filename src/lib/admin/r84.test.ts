import { describe, expect, it } from 'vitest';
import { aiHealth, cohorts, dbHealth, diffDays, funnel, jobsHealth, missingInstructions, trainingOffsets, worstPhrase, type NumbersUser } from './numbers';
import { adminTabFor } from './home';

const NOW = new Date('2026-12-29T12:00:00Z'); // terça-feira
const at = (iso: string) => new Date(iso);
const u = (id: string, createdAt: string, timezone = 'Europe/Lisbon', onboarded = true): NumbersUser => ({ id, createdAt: at(createdAt), timezone, onboarded });
const daysBefore = (n: number, hour = 12) => new Date(NOW.getTime() - n * 86_400_000 + (hour - 12) * 3_600_000);
const plus = (d: Date, days: number) => new Date(d.getTime() + days * 86_400_000);

describe('R84 dias depois do registo', () => {
  it('conta dias de calendário', () => {
    expect(diffDays('2026-12-01', '2026-12-08')).toBe(7);
    expect(diffDays('2026-03-28', '2026-03-30')).toBe(2); // mudança de hora
  });

  it('usa o fuso da pessoa: 23h30 em São Paulo ainda é o mesmo dia', () => {
    const sp = u('a', '2026-12-01T12:00:00Z', 'America/Sao_Paulo');
    // 2026-12-08 02:30 UTC = 7 dez, 23h30 em São Paulo → dia 6 (1.ª semana), não dia 7.
    expect([...trainingOffsets(sp, [at('2026-12-08T02:30:00Z')])]).toEqual([6]);
    const lx = u('b', '2026-12-01T12:00:00Z', 'Europe/Lisbon');
    expect([...trainingOffsets(lx, [at('2026-12-08T02:30:00Z')])]).toEqual([7]);
  });

  it('ignora treinos antes do registo', () => {
    expect(trainingOffsets(u('a', '2026-12-10T12:00:00Z'), [at('2026-12-09T12:00:00Z')]).size).toBe(0);
  });
});

describe('R84 do registo ao hábito', () => {
  it('só conta contas criadas entre 30 e 60 dias atrás e calcula cada passo', () => {
    const c = daysBefore(40);
    const users = [
      u('a', c.toISOString()),
      u('b', c.toISOString()),
      u('c', c.toISOString(), 'Europe/Lisbon', false),
      u('d', c.toISOString()),
      u('novo', daysBefore(10).toISOString()),
      u('velho', daysBefore(90).toISOString()),
    ];
    const t = new Map<string, Date[]>([
      ['a', [plus(c, 0), plus(c, 8), plus(c, 22)]],
      ['b', [plus(c, 1), plus(c, 9)]],
      ['c', [plus(c, 2)]],
      ['novo', [daysBefore(9)]],
    ]);
    const f = funnel(users, t, NOW);
    expect(f.total).toBe(4);
    expect(f.steps.map((s) => s.count)).toEqual([4, 3, 3, 2, 1]);
    expect(f.steps.map((s) => s.pct)).toEqual([100, 75, 75, 50, 25]);
    expect(f.few).toBe(true);
    expect(f.worst).toEqual({ from: 'created', to: 'onboarded', lost: 1 });
    expect(worstPhrase(f)).toBe('Onde se perde mais gente: entre o registo e as boas-vindas.');
  });

  it('sem contas no intervalo', () => {
    const f = funnel([u('a', daysBefore(5).toISOString())], new Map(), NOW);
    expect(f.total).toBe(0);
    expect(worstPhrase(f)).toMatch(/Ainda não há contas/);
  });

  it('limites 30 e 60 entram', () => {
    const f = funnel([u('a', daysBefore(30).toISOString()), u('b', daysBefore(60).toISOString()), u('c', daysBefore(61).toISOString())], new Map(), NOW);
    expect(f.total).toBe(2);
  });
});

describe('R84 quem volta', () => {
  it('agrupa por semana de registo (domingo) e só mostra semanas acabadas para todos', () => {
    // Semana de 2026-11-22 (domingo): contas a 22 e 28 nov.
    const a = u('a', '2026-11-22T10:00:00Z');
    const b = u('b', '2026-11-28T10:00:00Z');
    // Semana atual (27 dez): ainda nenhuma semana acabou.
    const c = u('c', '2026-12-27T10:00:00Z');
    const t = new Map<string, Date[]>([
      ['a', [at('2026-11-23T10:00:00Z'), at('2026-11-30T10:00:00Z'), at('2026-12-14T10:00:00Z')]], // dias 1, 8, 22
      ['b', [at('2026-11-28T18:00:00Z')]], // dia 0
    ]);
    const rows = cohorts([a, b, c], t, NOW, 6);
    expect(rows.map((r) => r.week)).toEqual(['2026-11-22', '2026-11-29', '2026-12-06', '2026-12-13', '2026-12-20', '2026-12-27']);
    expect(rows[0]).toEqual({ week: '2026-11-22', size: 2, w1: 100, w2: 50, w4: 50 });
    // b: 4.ª semana acaba ao dia 27 = 25 dez; já passou. a: 18 dez.
    expect(rows[5]).toEqual({ week: '2026-12-27', size: 1, w1: null, w2: null, w4: null });
    expect(rows[1]).toEqual({ week: '2026-11-29', size: 0, w1: null, w2: null, w4: null });
  });

  it('espera pela pessoa cujo fuso ainda não acabou a semana', () => {
    // Registo a 22 dez (Lisboa). 1.ª semana: dias 0–6 → até 28 dez. A 29 dez 00h30 em Lisboa já acabou; em São Paulo (28 dez 21h30) não.
    const now = at('2026-12-29T00:30:00Z');
    const lx = u('lx', '2026-12-22T12:00:00Z');
    const sp = u('sp', '2026-12-22T12:00:00Z', 'America/Sao_Paulo');
    expect(cohorts([lx], new Map(), now, 1)[0]).toMatchObject({ w1: null }); // a semana de 20 dez é a anterior
    const rows = cohorts([lx, sp], new Map(), now, 2);
    expect(rows[0]!.week).toBe('2026-12-20');
    expect(rows[0]!.w1).toBeNull();
    expect(cohorts([lx], new Map(), now, 2)[0]!.w1).toBe(0);
  });
});

describe('R84 traduções e estado', () => {
  it('«Como se faz» em falta numa língua', () => {
    expect(missingInstructions({ en: ['Lift'] }, 'pt-PT')).toBe(true);
    expect(missingInstructions({ en: ['Lift'], 'pt-PT': ['Levanta'] }, 'pt-PT')).toBe(false);
    expect(missingInstructions({ en: ['Lift'], 'pt-PT': [' '] }, 'pt-PT')).toBe(true);
    expect(missingInstructions({ 'pt-PT': ['x'] }, 'pt-BR')).toBe(false);
    expect(missingInstructions(null, 'pt-BR')).toBe(false);
  });

  it('estado das tarefas, IA e base', () => {
    expect(jobsHealth(null, false, NOW)).toBe('fail');
    expect(jobsHealth(null, true, NOW)).toBe('none');
    expect(jobsHealth(new Date(NOW.getTime() - 30 * 60_000), true, NOW)).toBe('ok');
    expect(jobsHealth(new Date(NOW.getTime() - 3 * 3_600_000), true, NOW)).toBe('warn');
    expect(jobsHealth(new Date(NOW.getTime() - 7 * 3_600_000), true, NOW)).toBe('fail');
    expect(aiHealth(null, 0, NOW)).toBe('ok');
    expect(aiHealth(null, 2, NOW)).toBe('warn');
    expect(aiHealth(new Date(NOW.getTime() - 40 * 60_000), 0, NOW)).toBe('warn');
    expect(aiHealth(new Date(NOW.getTime() - 4 * 3_600_000), 0, NOW)).toBe('fail');
    expect(dbHealth(38)).toBe('ok');
    expect(dbHealth(900)).toBe('warn');
    expect(dbHealth(null)).toBe('fail');
  });

  it('as páginas novas acendem Mais', () => {
    expect(adminTabFor('/admin/status')).toBe('more');
    expect(adminTabFor('/admin/translations')).toBe('more');
  });
});
