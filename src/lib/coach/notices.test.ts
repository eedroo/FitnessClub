import { describe, expect, it } from 'vitest';
import { agoLabel, groupNotices, isNoticeKey, noticeBucket, noticeData, noticeHref, noticeTarget } from './notices';

const now = new Date('2026-12-22T15:00:00Z'); // terça; a semana começa a domingo, 20
describe('avisos do coach', () => {
  it('agrupa em Hoje, Esta semana e Antes no fuso do coach', () => {
    expect(noticeBucket(new Date('2026-12-22T09:00:00Z'), 'Europe/Lisbon', now)).toBe('today');
    expect(noticeBucket(new Date('2026-12-20T09:00:00Z'), 'Europe/Lisbon', now)).toBe('week');
    expect(noticeBucket(new Date('2026-12-19T22:00:00Z'), 'Europe/Lisbon', now)).toBe('older');
    // 02:00 UTC de dia 22 ainda é dia 21 em São Paulo
    expect(noticeBucket(new Date('2026-12-22T02:00:00Z'), 'America/Sao_Paulo', now)).toBe('week');
    const g = groupNotices([{ createdAt: new Date('2026-12-10T09:00:00Z') }, { createdAt: new Date('2026-12-22T09:00:00Z') }], 'UTC', now);
    expect(g.map((x) => x.bucket)).toEqual(['today', 'older']);
  });
  it('só as chaves combinadas; o chat normal não entra', () => {
    expect(isNoticeKey('studentTrained')).toBe(true);
    expect(isNoticeKey('commentReply')).toBe(true);
    expect(isNoticeKey('chat')).toBe(false);
  });
  it('com o vínculo terminado, sem textos de mensagens nem dados de saúde', () => {
    const d = { name: 'Carol', text: 'Senti o joelho', workout: 'Pernas' };
    expect(noticeData(d, true)).toEqual(d);
    expect(noticeData(d, false)).toEqual({ name: 'Carol', workout: 'Pernas' });
  });
  it('o toque abre a página certa, ou os Alunos se já não existe ou o vínculo terminou', () => {
    expect(noticeTarget('/coach/students/s1/sessions/x1')).toEqual({ kind: 'session', id: 'x1' });
    expect(noticeTarget('/sessions/x1/conversation')).toEqual({ kind: 'session', id: 'x1' });
    expect(noticeTarget('/coach/students/s1/forms/f1')).toEqual({ kind: 'form', id: 'f1' });
    expect(noticeTarget('/programs/p1')).toEqual({ kind: 'program', id: 'p1' });
    expect(noticeTarget('/tickets/t1')).toEqual({ kind: 'ticket', id: 't1' });
    expect(noticeTarget('/coach/students/s1?tab=body')).toEqual({ kind: 'student', id: 's1' });
    expect(noticeTarget('/coach/ai')).toEqual({ kind: 'page' });
    expect(noticeHref({ url: '/programs/p1', linkId: 'l', linkActive: true, targetExists: true })).toBe('/programs/p1');
    expect(noticeHref({ url: '/programs/p1', linkId: 'l', linkActive: true, targetExists: false })).toBe('/coach/students');
    expect(noticeHref({ url: '/programs/p1', linkId: 'l', linkActive: false, targetExists: true })).toBe('/coach/students');
    expect(noticeHref({ url: '/coach/ai', linkId: null, linkActive: false, targetExists: true })).toBe('/coach/ai');
  });
});

describe('quando', () => {
  it('minutos e horas hoje, dia da semana nesta semana, dia e mês antes', () => {
    expect(agoLabel(new Date('2026-12-22T14:40:00Z'), 'UTC', 'en', now)).toBe('20 min ago');
    expect(agoLabel(new Date('2026-12-22T11:00:00Z'), 'UTC', 'pt-PT', now)).toMatch(/^Há 4 h/);
    expect(agoLabel(new Date('2026-12-21T01:00:00Z'), 'UTC', 'pt-PT', now)).toBe('Segunda-feira');
    expect(agoLabel(new Date('2026-12-10T09:00:00Z'), 'UTC', 'en', now)).toMatch(/10/);
  });
});
