import { notFound, redirect } from 'next/navigation';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { noticeHref, noticeTarget, type NoticeTarget } from '@/lib/coach/notices';

/** Ainda existe aquilo que o aviso abre? (programa arquivado, sessão apagada, aluno sem vínculo… levam aos Alunos) */
async function targetExists(coachId: string, target: NoticeTarget): Promise<boolean> {
  switch (target.kind) {
    case 'session':
      return !!(await db.fitnessSession.findUnique({ where: { id: target.id }, select: { id: true } }));
    case 'program':
      return !!(await db.fitnessProgram.findFirst({ where: { id: target.id, archivedAt: null }, select: { id: true } }));
    case 'ticket':
      return !!(await db.coachTicket.findUnique({ where: { id: target.id }, select: { id: true } }));
    case 'form':
      return !!(await db.coachFormResponse.findUnique({ where: { id: target.id }, select: { id: true } }));
    case 'student':
      return !!(await db.coachLink.findFirst({ where: { coachId, studentId: target.id, status: 'ACTIVE' }, select: { id: true } }));
    default:
      return true;
  }
}

/** R56 — Toque num aviso: abre a página certa; se já não existe ou o vínculo terminou, os Alunos. */
export default async function OpenNoticePage({ params }: { params: { id: string } }) {
  const uid = (await auth())?.user?.id;
  if (!uid) redirect('/login');
  const n = await db.coachNotice.findFirst({ where: { id: params.id.slice(0, 40), coachId: uid }, select: { url: true, linkId: true, link: { select: { status: true } } } });
  if (!n) notFound();
  const linkActive = n.link?.status === 'ACTIVE';
  const exists = n.linkId && !linkActive ? false : await targetExists(uid, noticeTarget(n.url));
  redirect(noticeHref({ url: n.url, linkId: n.linkId, linkActive, targetExists: exists }));
}
