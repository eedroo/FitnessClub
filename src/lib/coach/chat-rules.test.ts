import { describe, expect, it } from 'vitest';
import { chatPushKey, chatSendBlock } from './chat-rules';
import { canChat, canReadChatArchive, type LinkFacts } from './permissions';

const consent = new Date('2026-12-01T00:00:00Z');
const active: LinkFacts = { coachId: 'coach', studentId: 'ana', status: 'ACTIVE', consentAt: consent };
const ok = { canWrite: true, canRead: true, sentToday: 0, perDay: 200, hasText: true, hasPhoto: false };

describe('chat 1:1', () => {
  it('não há chat entre pessoas comuns (sem vínculo coach–aluno)', () => {
    expect(canChat('ana', 'bia', null)).toBe(false);
    expect(canChat('ana', 'bia', { ...active, coachId: 'ana', studentId: 'carla' })).toBe(false);
    expect(canChat('coach', 'ana', active)).toBe(true);
  });
  it('depois do fim: os dois leem o arquivo, ninguém escreve', () => {
    const ended = { ...active, status: 'ENDED' as const };
    expect(canChat('coach', 'ana', ended)).toBe(false);
    expect(canReadChatArchive('ana', ended)).toBe(true);
    expect(canReadChatArchive('bia', ended)).toBe(false);
    expect(chatSendBlock({ ...ok, canWrite: false })).toBe('archived');
  });
  it('limite diário da config, mensagem vazia e sem acesso', () => {
    expect(chatSendBlock(ok)).toBeNull();
    expect(chatSendBlock({ ...ok, sentToday: 200 })).toBe('limit');
    expect(chatSendBlock({ ...ok, hasText: false })).toBe('empty');
    expect(chatSendBlock({ ...ok, hasText: false, hasPhoto: true })).toBeNull();
    expect(chatSendBlock({ ...ok, canRead: false, canWrite: false })).toBe('no_access');
  });
  it('push agrupado', () => {
    expect(chatPushKey(1)).toBe('chat');
    expect(chatPushKey(3)).toBe('chatMany');
  });
});
