import { describe, expect, it } from 'vitest';
import { ownPrivateUrl, privatePath, privatePathKind, signMediaUrl, verifyMediaSig } from './private';

const now = Date.UTC(2026, 11, 11, 12);

describe('links privados', () => {
  it('assinatura válida dentro do prazo; expirada ou alterada não', () => {
    const url = new URL(signMediaUrl('segredo', 'm1', 3600, now), 'https://x');
    const e = url.searchParams.get('e');
    const s = url.searchParams.get('s');
    expect(verifyMediaSig('segredo', 'm1', e, s, now)).toBe(true);
    expect(verifyMediaSig('segredo', 'm1', e, s, now + 3601_000)).toBe(false);
    expect(verifyMediaSig('segredo', 'm2', e, s, now)).toBe(false);
    expect(verifyMediaSig('outro', 'm1', e, s, now)).toBe(false);
    expect(verifyMediaSig('segredo', 'm1', String(Number(e) + 100), s, now)).toBe(false);
    expect(verifyMediaSig('segredo', 'm1', null, null, now)).toBe(false);
  });
  it('caminhos por pessoa e tipo', () => {
    expect(privatePath('COACH_DOC', 'u1', 'Cédula final.pdf')).toBe('coach/docs/u1/C-dula-final.pdf');
    expect(privatePathKind('coach/docs/u1/a.pdf', 'u1')).toBe('COACH_DOC');
    expect(privatePathKind('coach/docs/u1/a.pdf', 'u2')).toBeNull();
    expect(privatePathKind('posts/u1/a.jpg', 'u1')).toBeNull();
    expect(ownPrivateUrl('https://abc.private.blob.vercel-storage.com/coach/tickets/u1/v-xyz.mp4', 'u1', 'TICKET')).toBe(true);
    expect(ownPrivateUrl('https://abc.private.blob.vercel-storage.com/coach/tickets/u1/v.mp4', 'u1', 'CHAT')).toBe(false);
    expect(ownPrivateUrl('https://evil.com/coach/tickets/u1/v.mp4', 'u1', 'TICKET')).toBe(false);
    expect(ownPrivateUrl('local:coach/chat/u1/f.jpg', 'u1', 'CHAT')).toBe(true);
  });
});

describe('fotos de acompanhamento (R13)', () => {
  it('têm pasta própria e só da própria pessoa', () => {
    expect(privatePath('PROGRESS', 'u1', 'progresso.jpg')).toBe('coach/progress/u1/progresso.jpg');
    expect(privatePathKind('coach/progress/u1/progresso.jpg', 'u1')).toBe('PROGRESS');
    expect(privatePathKind('coach/progress/u1/progresso.jpg', 'u2')).toBeNull();
    expect(ownPrivateUrl('local:coach/progress/u1/progresso-ab12.jpg', 'u1', 'PROGRESS')).toBe(true);
    expect(ownPrivateUrl('local:coach/progress/u1/progresso-ab12.jpg', 'u1', 'CHAT')).toBe(false);
  });
});
