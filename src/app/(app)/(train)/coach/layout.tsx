import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { getCoachContext } from '@/lib/coach/server';
import { CoachModeGate } from '@/components/coach/CoachModeGate';

/**
 * R57 — A área do coach só se usa no modo coach. No modo pessoal (por exemplo, ao tocar numa notificação do coach),
 * em vez da página aparece «Isto é do modo coach» com «Mudar para o modo coach», que troca e abre a mesma página.
 */
export default async function CoachAreaLayout({ children }: { children: ReactNode }) {
  const uid = (await auth())?.user?.id;
  if (!uid) redirect('/login');
  const ctx = await getCoachContext(uid);
  // Quem não é coach (ou sem o módulo visível) cai no 404 das próprias páginas.
  if (ctx.profile && ctx.visible && !ctx.coachMode) return <CoachModeGate />;
  return children;
}
