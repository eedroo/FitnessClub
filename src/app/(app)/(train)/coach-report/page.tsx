import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { pendingWeekPlan } from '@/lib/coach/week-plan-server';

/**
 * Endereço antigo do relatório da semana (avisos já enviados apontam para aqui). Desde a R34 o planeamento da semana e
 * os relatórios têm páginas próprias: segue para os dias por responder, senão para o último relatório, senão para a lista.
 */
export default async function CoachReportRedirect() {
  const { userId } = await bodyPage();
  if (await pendingWeekPlan(userId)) redirect('/coach-plan');
  const last = await db.coachReport.findFirst({ where: { studentId: userId }, orderBy: { sentAt: 'desc' }, select: { id: true } });
  redirect(last ? `/coach-reports/${last.id}` : '/coach-reports');
}
