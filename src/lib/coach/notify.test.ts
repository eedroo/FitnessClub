import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const m = vi.hoisted(() => ({ notices: [] as Record<string, unknown>[], push: vi.fn() }));

vi.mock('@/lib/db', () => ({
  db: {
    user: { findUnique: vi.fn(async () => ({ locale: 'PT_PT' })) },
    coachNotice: { create: vi.fn(async ({ data }) => (m.notices.push(data), data)) },
  },
}));
vi.mock('@/lib/notifications/send', () => ({ pushToUser: m.push }));
vi.mock('@/lib/notifications/content', () => ({ coachNotification: () => ({ title: 't', body: 'b', url: '/' }) }));

import { notifyCoach } from './notify';

describe('avisos do coach (R56)', () => {
  beforeEach(() => {
    m.notices = [];
    m.push.mockReset();
  });

  it('com as notificações desligadas (nenhum push enviado), o aviso fica guardado', async () => {
    m.push.mockResolvedValue(0); // sem subscrições / notificações desligadas
    await notifyCoach('coach', 'studentTrained', '/coach/students/s/sessions/x', { name: 'Carol', workout: 'Pernas', sets: 18 }, undefined, { linkId: 'l1' });
    expect(m.notices).toEqual([{ coachId: 'coach', linkId: 'l1', key: 'studentTrained', data: { name: 'Carol', workout: 'Pernas', sets: 18 }, url: '/coach/students/s/sessions/x' }]);
  });

  it('se o push falhar, o aviso continua guardado', async () => {
    m.push.mockRejectedValue(new Error('push down'));
    await notifyCoach('coach', 'photoSent', '/coach/students/s', { name: 'Carol' }, undefined, { linkId: 'l1' });
    expect(m.notices).toHaveLength(1);
  });

  it('resposta a um comentário: o push é «chat», o aviso é «commentReply»', async () => {
    m.push.mockResolvedValue(1);
    await notifyCoach('coach', 'chat', '/sessions/x/conversation', { name: 'Carol', text: 'ok' }, 'tag', { linkId: 'l1', key: 'commentReply', data: { name: 'Carol', text: 'ok' } });
    expect(m.notices[0]).toMatchObject({ key: 'commentReply' });
  });

  it('sem `notice` (ex.: mensagens do chat, avisos ao aluno) nada fica guardado', async () => {
    m.push.mockResolvedValue(1);
    await notifyCoach('aluno', 'comment', '/sessions/x/conversation', { name: 'Ana' });
    await notifyCoach('coach', 'chat', '/chat/l1', { name: 'Carol', text: 'oi' });
    expect(m.notices).toHaveLength(0);
  });
});
