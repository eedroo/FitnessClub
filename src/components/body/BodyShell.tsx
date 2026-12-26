import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import { BodyNav } from './BodyNav';
import { ActiveSessionPill } from './ActiveSessionPill';

/** Layout do treino: conteúdo, pílula da sessão em curso e a navegação própria. */
export async function BodyShell({
  children,
  activeSession,
  coach,
}: {
  children: ReactNode;
  activeSession: { startedAt: string } | null;
  /** Modo coach (R57): Alunos · Programas · Hoje (ao centro) · Mensagens · Eu (com o número de mensagens e dúvidas por ver). */
  coach?: { unread: number } | null;
}) {
  const t = await getTranslations('fitness');
  const tc = await getTranslations('coach.nav');
  return (
    <div className="mg-body-shell">
      {children}
      {activeSession && <ActiveSessionPill startedAt={activeSession.startedAt} hideOn="/session" />}
      {coach ? (
        <BodyNav
          label={tc('label')}
          items={[
            { href: '/coach/students', label: tc('students'), match: ['/coach/students', '/coaches'], icon: 'students' },
            { href: '/coach/programs', label: tc('programs'), match: ['/coach/programs', '/programs', '/workouts'], icon: 'programs' },
            { href: '/coach', label: tc('today'), match: ['/coach$', '/coach/ai', '/coach/todo', '/coach/notices', '/coach/upcoming'], icon: 'today' },
            { href: '/coach/inbox', label: tc('inbox'), match: ['/coach/inbox', '/coach/tickets', '/chat', '/tickets'], icon: 'inbox', badge: coach.unread },
            { href: '/corpo', label: tc('me'), match: ['/corpo', '/weight', '/achievements', '/settings'], icon: 'me' },
          ]}
        />
      ) : (
        <BodyNav
          label={t('nav.label')}
          items={[
            { href: '/feed', label: t('nav.feed'), match: ['/feed', '/friends', '/u', '/p', '/groups', '/invites', '/ranking'] },
            { href: '/programs', label: t('nav.workouts'), match: ['/programs', '/workouts', '/exercises', '/ai', '/insights'] },
            { href: '/', label: t('nav.today'), match: ['/', '/day'] },
            { href: '/sessions', label: t('nav.sessions'), match: ['/sessions', '/session', '/activities'] },
            { href: '/corpo', label: t('nav.body'), match: ['/corpo', '/weight', '/achievements'] },
          ]}
        />
      )}
    </div>
  );
}
