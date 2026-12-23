import { db } from '@/lib/db';
import { getCoachContext } from './server';
import { canSeeCoachAbout, canSeeCoachTeam, coachProfileRedirect, teamMembers } from './permissions';

export interface CoachPublic {
  verified: true;
  about: { bio: string | null; gallery: string[] } | null;
  team: { userId: string; handle: string | null; name: string; avatarUrl: string | null; level: number }[] | null;
  /** Vínculo ativo de quem vê com este coach (para «Enviar mensagem», «Terminar ligação» e «Aparecer na equipa»). */
  myLink: { id: string; showInTeam: boolean } | null;
}

/**
 * R48 — O perfil de coach dentro de `/u/[handle]`: só para coaches verificados. Sobre para toda a app (exceto
 * bloqueados, com o módulo visível para quem vê); Equipa só para o coach e os alunos ativos. Poucas consultas: o
 * contexto do coach de quem vê vem da cache do pedido.
 */
export async function getCoachPublic(viewerId: string, coachId: string, blocked: boolean): Promise<CoachPublic | null> {
  const [cp, ctx, links] = await Promise.all([
    db.coachProfile.findUnique({ where: { userId: coachId }, select: { status: true, bio: true, gallery: true } }),
    getCoachContext(viewerId),
    db.coachLink.findMany({ where: { coachId, studentId: viewerId }, select: { id: true, coachId: true, studentId: true, status: true, consentAt: true, showInTeam: true } }),
  ]);
  if (cp?.status !== 'VERIFIED') return null;
  const facts = { viewerId, coachId, status: cp.status, moduleVisible: ctx.visible, blocked, links };
  const aboutOk = canSeeCoachAbout(facts);
  const teamOk = canSeeCoachTeam(facts);
  let team: CoachPublic['team'] = null;
  if (teamOk) {
    const active = await db.coachLink.findMany({
      where: { coachId, status: 'ACTIVE', consentAt: { not: null }, showInTeam: true },
      orderBy: { acceptedAt: 'asc' },
      select: {
        coachId: true,
        studentId: true,
        status: true,
        consentAt: true,
        showInTeam: true,
        student: { select: { name: true, socialProfile: { select: { handle: true, displayName: true, avatarUrl: true } }, game: { select: { level: true } } } },
      },
    });
    team = teamMembers(active).map((l) => ({
      userId: l.studentId,
      handle: l.student.socialProfile?.handle ?? null,
      name: l.student.socialProfile?.displayName || l.student.name || '—',
      avatarUrl: l.student.socialProfile?.avatarUrl ?? null,
      level: l.student.game?.level ?? 1,
    }));
  }
  const mine = links.find((l) => l.status === 'ACTIVE' && l.consentAt);
  return {
    verified: true,
    about: aboutOk ? { bio: cp.bio, gallery: cp.gallery } : null,
    team,
    myLink: mine && !blocked ? { id: mine.id, showInTeam: mine.showInTeam } : null,
  };
}

/** `/coaches/[id]` → `/u/[handle]`, ou nulo para ficar na página atual (ver `coachProfileRedirect`). */
export async function coachRedirectFor(viewerId: string, coachId: string): Promise<string | null> {
  if (viewerId === coachId) return null;
  const [cp, prof, ctx, links, block] = await Promise.all([
    db.coachProfile.findUnique({ where: { userId: coachId }, select: { status: true } }),
    db.socialProfile.findUnique({ where: { userId: coachId }, select: { handle: true } }),
    getCoachContext(viewerId),
    db.coachLink.findMany({ where: { coachId, studentId: viewerId }, select: { coachId: true, studentId: true, status: true, consentAt: true } }),
    db.block.findFirst({ where: { OR: [{ blockerId: viewerId, blockedId: coachId }, { blockerId: coachId, blockedId: viewerId }] }, select: { blockerId: true } }),
  ]);
  return coachProfileRedirect({ viewerId, coachId, status: cp?.status, moduleVisible: ctx.visible, blocked: !!block, links, handle: prof?.handle ?? null });
}
