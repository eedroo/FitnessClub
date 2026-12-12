import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { getEntitlements } from '@/lib/entitlements/server';
import { getActiveSessionBrief } from '@/lib/fitness/queries';
import { BodyShell } from '@/components/body/BodyShell';
import { getCoachContext } from '@/lib/coach/server';
import { coachInboxCount } from '@/lib/coach/chat';

/** Os treinos (recurso `pro`), com navegação própria; sem acesso, o cadeado premium em `/locked`. */
export default async function TrainLayout({ children }: { children: ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect('/login');
  const entitlements = await getEntitlements(session.user.id);
  if (!entitlements.features.pro) redirect('/locked');
  const [active, coachCtx] = await Promise.all([getActiveSessionBrief(session.user.id), getCoachContext(session.user.id)]);
  // Modo coach: a navegação passa a ser a do coach (as mensagens e dúvidas por ver aparecem no separador).
  const coach = coachCtx.coachMode ? { unread: await coachInboxCount(session.user.id) } : null;

  return (
    <BodyShell activeSession={active} coach={coach}>
      <div id="main">{children}</div>
    </BodyShell>
  );
}
