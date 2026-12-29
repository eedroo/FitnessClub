import { describe, expect, it } from 'vitest';
import {
  adminTabFor, agoLabel, changedCount, configSlug, daysAgo, deltaLabel, parsePeopleFilter, parseQuery, peopleWhere, personBadge, personLine,
  pointsLabel, queueRows, weekNumbers,
} from './home';
import { CONFIG_GROUPS } from '@/lib/config/fields';

const NOW = new Date('2026-12-20T15:00:00Z');
const daysBefore = (n: number, h = 0) => new Date(NOW.getTime() - n * 86_400_000 - h * 3_600_000);

describe('separadores do admin', () => {
  it('os endereços antigos acendem o seu separador', () => {
    expect(adminTabFor('/admin')).toBe('home');
    expect(adminTabFor('/admin/users/abc')).toBe('people');
    expect(adminTabFor('/admin/trained')).toBe('people');
    expect(adminTabFor('/admin/coaches')).toBe('coaches');
    expect(adminTabFor('/admin/push')).toBe('notices');
    for (const p of ['/admin/features', '/admin/ai', '/admin/reports', '/admin/requests', '/admin/passwords', '/admin/bots', '/admin/config/ia', '/admin/more'])
      expect(adminTabFor(p)).toBe('more');
    expect(adminTabFor('/admin/usersx')).toBe('home');
  });
});

describe('tempos relativos (fuso de Lisboa)', () => {
  it('minutos, horas, ontem e dias', () => {
    expect(agoLabel(new Date(NOW.getTime() - 40 * 60_000), NOW)).toBe('Há 40 min');
    expect(agoLabel(new Date(NOW.getTime() - 3 * 3_600_000), NOW)).toBe('Há 3 h');
    expect(agoLabel(daysBefore(1), NOW)).toBe('Ontem');
    expect(agoLabel(daysBefore(5), NOW)).toBe('Há 5 dias');
  });
  it('conta dias de calendário no fuso, não blocos de 24 h', () => {
    const late = new Date('2026-12-19T23:30:00Z'); // 23:30 em Lisboa (inverno = UTC)
    expect(daysAgo(late, new Date('2026-12-20T00:10:00Z'))).toBe(1);
    // São Paulo: 23:30 UTC do dia 19 ainda é dia 19 às 20:30; 03:10 UTC do dia 20 ainda é dia 20 às 00:10
    expect(daysAgo(new Date('2026-12-20T02:30:00Z'), new Date('2026-12-20T03:10:00Z'), 'America/Sao_Paulo')).toBe(1);
  });
});

describe('Por tratar', () => {
  const empty = { reports: { count: 0, oldest: null }, passwords: { count: 0, oldest: null }, coaches: { count: 0, oldest: null }, premiumRequests: 0, coachPlanRequests: 0, ideas: { count: 0, people: 0 } };
  it('sem nada, sem linhas («Tudo em dia»)', () => expect(queueRows(empty, NOW)).toEqual([]));
  it('pela ordem pedida e só as que têm alguma coisa', () => {
    const rows = queueRows(
      { ...empty, ideas: { count: 2, people: 2 }, reports: { count: 1, oldest: daysBefore(1) }, coaches: { count: 1, oldest: daysBefore(3) }, premiumRequests: 2, coachPlanRequests: 1 },
      NOW,
    );
    expect(rows.map((r) => r.key)).toEqual(['reports', 'coaches', 'plans', 'ideas']);
    expect(rows[0]!.hint).toBe('A mais antiga é de ontem');
    expect(rows[1]!.hint).toBe('Espera há 3 dias');
    expect(rows[2]).toMatchObject({ count: 3, hint: '2 Premium, 1 de coach', href: '/admin/users#premium' });
    expect(rows[3]!.hint).toBe('De 2 pessoas');
  });
});

describe('últimos 7 dias', () => {
  it('compara com os 7 anteriores e só conta treinos (sessões com séries ou atividades)', () => {
    const signups = [
      { userId: 'a', createdAt: daysBefore(2) },
      { userId: 'b', createdAt: daysBefore(9) },
      { userId: 'c', createdAt: daysBefore(16) },
      { userId: 'd', createdAt: daysBefore(17) },
      { userId: 'e', createdAt: daysBefore(24) },
    ];
    const trainings = [
      { userId: 'a', at: daysBefore(1) },
      { userId: 'a', at: daysBefore(0, 2) },
      { userId: 'b', at: daysBefore(8) },
      { userId: 'c', at: daysBefore(7, 1) }, // dia 9 depois do registo: voltou na 2.ª semana
      { userId: 'e', at: daysBefore(14, 1) }, // dia 10: voltou
    ];
    const w = weekNumbers(signups, trainings, NOW);
    expect(w.newAccounts).toEqual({ cur: 1, prev: 1 });
    expect(w.trained).toEqual({ cur: 1, prev: 2 });
    expect(w.workouts).toEqual({ cur: 2, prev: 2 });
    expect(w.returned).toEqual({ cur: 50, prev: 100, curBase: 2, prevBase: 1 });
  });
  it('sem contas, a percentagem fica por mostrar', () => {
    expect(weekNumbers([], [], NOW).returned.cur).toBeNull();
    expect(pointsLabel(null, 10)).toBeNull();
  });
  it('as setas e as percentagens', () => {
    expect(deltaLabel({ cur: 12, prev: 9 })).toEqual({ text: '▲ 3 (33,3 %)', dir: 'up' });
    expect(deltaLabel({ cur: 1, prev: 3 }).dir).toBe('down');
    expect(deltaLabel({ cur: 4, prev: 4 }).text).toBe('Igual');
    expect(deltaLabel({ cur: 4, prev: 0 }).text).toBe('▲ 4');
    expect(pointsLabel(35, 31)?.text).toBe('▲ 4 pontos');
  });
});

describe('Pessoas', () => {
  it('filtros e pesquisa', () => {
    expect(parsePeopleFilter('stopped')).toBe('stopped');
    expect(parsePeopleFilter('xpto')).toBe('all');
    expect(parseQuery(' @Ana ')).toEqual({ text: 'ana', handleOnly: true });
    expect(parseQuery('ana@x')).toEqual({ text: 'ana@x', handleOnly: false });
  });
  it('sem bots, e «Paradas» inclui quem nunca treinou com conta de 14 dias ou mais', () => {
    const w = peopleWhere('stopped', { text: '', handleOnly: false }, NOW) as { AND: Record<string, unknown>[] };
    expect(w.AND[0]).toEqual({ isBot: false });
    const from = daysBefore(14);
    expect(w.AND).toContainEqual({ createdAt: { lte: from } });
    expect(w.AND).toContainEqual({ fitnessSessions: { none: { endedAt: { gte: from }, sets: { some: {} } } } });
    expect(w.AND).toContainEqual({ activities: { none: { startedAt: { gte: from } } } });
  });
  it('a frase e a etiqueta', () => {
    expect(personLine({ createdAt: daysBefore(90), lastTrainedAt: daysBefore(0, 1), workouts: 61 }, NOW)).toBe('Treinou hoje, 61 treinos');
    expect(personLine({ createdAt: daysBefore(90), lastTrainedAt: daysBefore(19), workouts: 14 }, NOW)).toBe('Parada há 19 dias, 14 treinos');
    expect(personLine({ createdAt: daysBefore(1), lastTrainedAt: null, workouts: 0 }, NOW)).toBe('Conta de ontem, sem treinos');
    expect(personLine({ createdAt: daysBefore(30), lastTrainedAt: daysBefore(2), workouts: 1 }, NOW)).toBe('Treinou há 2 dias, 1 treino');
    expect(personBadge({ coach: true, premium: true, student: false, createdAt: daysBefore(1) }, NOW)).toBe('Coach');
    expect(personBadge({ coach: false, premium: false, student: false, createdAt: daysBefore(1) }, NOW)).toBe('Nova');
    expect(personBadge({ coach: false, premium: false, student: false, createdAt: daysBefore(10) }, NOW)).toBeNull();
  });
});

describe('configuração por grupo', () => {
  it('um endereço por grupo, sem repetidos', () => {
    const slugs = CONFIG_GROUPS.map((g) => configSlug(g.title));
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(configSlug('Coach (geral)')).toBe('coach-geral');
    expect(configSlug('Plano grátis (utilizadores)')).toBe('plano-gratis-utilizadores');
  });
  it('conta os valores diferentes da origem', () => {
    expect(changedCount(['a', 'b', 'c'], { a: 1, b: true, c: 3 }, { a: 1, b: false, c: 2 })).toBe(2);
  });
});
