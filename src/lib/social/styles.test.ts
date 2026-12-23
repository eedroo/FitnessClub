import { describe, expect, it } from 'vitest';
import { allowedStyles, countStyles, initialStyle, postStyle, storyStyle, styleOrder, type StyleRow } from './styles';
import type { WorkoutSnapshot } from './rules';

const session: WorkoutSnapshot = { kind: 'session', name: 'Pernas', date: '2026-12-23', durationSec: 3000, sets: 18, volumeKg: 12480, prs: 1, exercises: [] };
const badge: WorkoutSnapshot = { kind: 'badge', id: 'first', earnedOn: '2026-12-23' };

describe('styleOrder (R47)', () => {
  it('é estável por pessoa, tem os cinco e o Separado no fim', () => {
    const a = styleOrder('user-a');
    expect(styleOrder('user-a')).toEqual(a);
    expect([...a].sort()).toEqual(['CLASSIC', 'FOOTER', 'GLASS', 'NUMBER', 'SEPARATE']);
    expect(a[4]).toBe('SEPARATE');
  });
  it('baralha entre pessoas: cada um dos quatro aparece primeiro', () => {
    const firsts = new Set(Array.from({ length: 200 }, (_, i) => styleOrder(`u${i}`)[0]));
    expect([...firsts].sort()).toEqual(['CLASSIC', 'FOOTER', 'GLASS', 'NUMBER']);
  });
});

describe('initialStyle e allowedStyles', () => {
  it('abre no último usado; na primeira vez, no primeiro da ordem', () => {
    expect(initialStyle('u1', 'GLASS', session)).toBe('GLASS');
    expect(initialStyle('u1', null, session)).toBe(styleOrder('u1')[0]);
  });
  it('conquistas não têm Número', () => {
    expect(allowedStyles(badge)).not.toContain('NUMBER');
    expect(initialStyle('u1', 'NUMBER', badge)).not.toBe('NUMBER');
  });
});

describe('postStyle: publicações antigas e sem estilo (regra do carrossel)', () => {
  const base = { style: null, carousel: false, images: ['/a.jpg'], workout: session };
  it('carrossel com foto e anexo → Clássico (o aspeto não muda)', () => expect(postStyle({ ...base, carousel: true })).toBe('CLASSIC'));
  it('foto e anexo sem carrossel → Separado', () => expect(postStyle(base)).toBe('SEPARATE'));
  it('sem foto ou sem anexo → sem estilo', () => {
    expect(postStyle({ ...base, images: [] })).toBeNull();
    expect(postStyle({ ...base, workout: null })).toBeNull();
  });
  it('guardado ganha; Número numa conquista vira Clássico', () => {
    expect(postStyle({ ...base, style: 'FOOTER' })).toBe('FOOTER');
    expect(postStyle({ ...base, style: 'NUMBER', workout: badge })).toBe('CLASSIC');
  });
  it('Story: o da publicação; Separado ou sem foto → Clássico', () => {
    expect(storyStyle('GLASS')).toBe('GLASS');
    expect(storyStyle('SEPARATE')).toBe('CLASSIC');
    expect(storyStyle(null)).toBe('CLASSIC');
  });
});

describe('countStyles (cartão do admin)', () => {
  const r = (authorId: string, style: StyleRow['style'], styleShown: StyleRow['styleShown'], extra: Partial<StyleRow> = {}): StyleRow => ({
    authorId, style, styleShown, images: 1, hasWorkout: true, isBot: false, ...extra,
  });
  it('conta publicações e pessoas por estilo, e quem trocou', () => {
    const s = countStyles([r('a', 'FOOTER', 'FOOTER'), r('a', 'FOOTER', 'GLASS'), r('b', 'FOOTER', 'FOOTER'), r('c', 'GLASS', 'CLASSIC')]);
    expect(s.total).toBe(4);
    expect(s.switched).toBe(2);
    expect(s.rows[0]).toEqual({ style: 'FOOTER', posts: 3, people: 2 });
    expect(s.rows.find((x) => x.style === 'GLASS')).toEqual({ style: 'GLASS', posts: 1, people: 1 });
  });
  it('sem bots, sem antigas (sem estilo mostrado), só com foto e anexo', () => {
    const s = countStyles([
      r('bot', 'FOOTER', 'FOOTER', { isBot: true }),
      r('a', 'CLASSIC', null),
      r('a', 'GLASS', 'GLASS', { images: 0 }),
      r('a', 'GLASS', 'GLASS', { hasWorkout: false }),
      r('b', 'NUMBER', 'NUMBER'),
    ]);
    expect(s.total).toBe(1);
    expect(s.rows[0]).toEqual({ style: 'NUMBER', posts: 1, people: 1 });
  });
});
