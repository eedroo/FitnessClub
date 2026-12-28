import { describe, expect, it } from 'vitest';
import { dayStarts, inboxTab, matchesName, messageWhen, questionFilter, receiptFor, sortConversations, sortQuestions } from './inbox';
import { isRedirectOnly } from '@/lib/nav-history';

const d = (s: string) => new Date(s);

describe('R65 inbox', () => {
  it('ordena conversas: por ler, depois recentes, sem mensagens no fim', () => {
    const rows = [
      { name: 'Zé', unread: 0, lastAt: null },
      { name: 'Ana', unread: 0, lastAt: d('2026-12-28T10:00:00Z') },
      { name: 'Bia', unread: 2, lastAt: d('2026-12-20T10:00:00Z') },
      { name: 'Ângela', unread: 0, lastAt: null },
      { name: 'Caio', unread: 0, lastAt: d('2026-12-28T12:00:00Z') },
    ];
    expect(sortConversations(rows).map((r) => r.name)).toEqual(['Bia', 'Caio', 'Ana', 'Ângela', 'Zé']);
  });

  it('procura sem acentos', () => {
    expect(matchesName('Inês Sá', 'ines')).toBe(true);
    expect(matchesName('Inês Sá', 'SA')).toBe(true);
    expect(matchesName('Carol', 'ine')).toBe(false);
    expect(matchesName('Carol', ' ')).toBe(true);
  });

  it('datas: hora hoje, ontem, dia da semana até 6 dias, depois data (no fuso de quem vê)', () => {
    const now = d('2026-12-28T15:00:00Z');
    const tz = 'Europe/Lisbon';
    expect(messageWhen(d('2026-12-28T09:05:00Z'), tz, 'pt-PT', now)).toEqual({ kind: 'time', time: '09:05' });
    expect(messageWhen(d('2026-12-27T23:30:00Z'), tz, 'pt-PT', now).kind).toBe('yesterday');
    expect(messageWhen(d('2026-12-22T10:00:00Z'), tz, 'pt-PT', now).kind).toBe('weekday');
    expect(messageWhen(d('2026-12-21T10:00:00Z'), tz, 'pt-PT', now)).toEqual({ kind: 'date', date: '21 dez' });
    // 01:00 em Lisboa a 28 é ainda 27 em São Paulo.
    expect(messageWhen(d('2026-12-28T01:00:00Z'), 'America/Sao_Paulo', 'pt-BR', now).kind).toBe('yesterday');
  });

  it('Lida só na última vista; Enviada na última por ler', () => {
    const r = receiptFor([
      { id: 'a', mine: true, read: true },
      { id: 'b', mine: true, read: true },
      { id: 'c', mine: false, read: true },
      { id: 'd', mine: true, read: false },
    ]);
    expect([...r.entries()]).toEqual([
      ['b', 'read'],
      ['d', 'sent'],
    ]);
    expect([...receiptFor([{ id: 'x', mine: true, read: true }]).entries()]).toEqual([['x', 'read']]);
  });

  it('separadores de dia no fuso de quem vê', () => {
    const msgs = [{ createdAt: '2026-12-27T10:00:00Z' }, { createdAt: '2026-12-27T22:00:00Z' }, { createdAt: '2026-12-28T00:30:00Z' }];
    expect([...dayStarts(msgs, 'UTC').keys()]).toEqual([0, 2]);
    expect([...dayStarts(msgs, 'America/Sao_Paulo').keys()]).toEqual([0]);
  });

  it('dúvidas abertas da mais antiga; filtros e separadores com valor por defeito', () => {
    const rows = [
      { id: 'n', createdAt: d('2026-12-27T00:00:00Z'), updatedAt: d('2026-12-27T00:00:00Z') },
      { id: 'o', createdAt: d('2026-12-20T00:00:00Z'), updatedAt: d('2026-12-28T00:00:00Z') },
    ];
    expect(sortQuestions(rows, 'open').map((r) => r.id)).toEqual(['o', 'n']);
    expect(sortQuestions(rows, 'resolved').map((r) => r.id)).toEqual(['o', 'n']);
    expect(questionFilter('x')).toBe('open');
    expect(inboxTab('questions')).toBe('questions');
    expect(inboxTab(undefined)).toBe('conversations');
  });

  it('URL antiga das dúvidas só redireciona', () => {
    expect(isRedirectOnly('/coach/tickets')).toBe(true);
    expect(isRedirectOnly('/tickets/abc')).toBe(false);
  });
});
