import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/admin';
import { mediaUrl } from '@/lib/media/private-server';
import { GlassCard } from '@/components/ui/GlassCard';
import { AdminCoachAdd, AdminCoachRow, type AdminCoach } from '@/components/admin/AdminCoachRow';
import { AdminCoachPlanRequests } from '@/components/admin/AdminCoachPlanRequests';
import { AdminCoachSignupLinks } from '@/components/admin/AdminCoachSignupLinks';
import { appUrl } from '@/lib/env';

/** Coaches: fila de verificação (pendentes primeiro), documento por link privado que expira, vagas e beta. */
export default async function AdminCoachesPage() {
  await requireAdmin();
  const rows = await db.coachProfile.findMany({
    orderBy: [{ submittedAt: 'desc' }],
    take: 200,
    select: {
      userId: true, country: true, bio: true, status: true, rejectReason: true, seats: true, beta: true, paid: true, pro: true, paidRequestedAt: true, documentId: true, submittedAt: true,
      user: { select: { name: true, email: true, socialProfile: { select: { displayName: true } }, _count: { select: { coachLinks: { where: { status: 'ACTIVE' } } } } } },
    },
  });
  const docs = await db.mediaFile.findMany({ where: { id: { in: rows.flatMap((r) => (r.documentId ? [r.documentId] : [])) } }, select: { id: true, name: true } });
  const docName = new Map(docs.map((d) => [d.id, d.name]));
  const order = { PENDING: 0, REJECTED: 1, VERIFIED: 2 } as const;
  const coaches: AdminCoach[] = await Promise.all(
    rows
      .sort((a, b) => order[a.status] - order[b.status])
      .map(async (r) => ({
        userId: r.userId,
        name: r.user.socialProfile?.displayName || r.user.name || '—',
        email: r.user.email,
        country: r.country,
        bio: r.bio,
        status: r.status,
        rejectReason: r.rejectReason,
        seats: r.seats,
        beta: r.beta,
        paid: r.paid,
        pro: r.pro,
        students: r.user._count.coachLinks,
        documentUrl: r.documentId ? await mediaUrl(r.documentId) : null,
        documentName: r.documentId ? (docName.get(r.documentId) ?? null) : null,
        submittedAt: r.submittedAt ? r.submittedAt.toLocaleDateString('pt-PT', { timeZone: 'Europe/Lisbon' }) : null,
      })),
  );
  const planRequests = rows
    .filter((r) => r.paidRequestedAt)
    .sort((a, b) => a.paidRequestedAt!.getTime() - b.paidRequestedAt!.getTime())
    .map((r) => ({
      userId: r.userId,
      name: r.user.socialProfile?.displayName || r.user.name || '—',
      email: r.user.email,
      when: r.paidRequestedAt!.toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon' }),
      paid: r.paid,
    }));
  const pendingCount = coaches.filter((c) => c.status === 'PENDING').length;
  // Convites para se tornar coach (R37): os mais recentes primeiro.
  const signups = await db.coachSignupInvite.findMany({
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: { id: true, token: true, note: true, inviteeName: true, createdAt: true, usedAt: true, revokedAt: true, usedBy: { select: { name: true, email: true } } },
  });
  const when = (d: Date) => d.toLocaleDateString('pt-PT', { timeZone: 'Europe/Lisbon' });
  return (
    <>
      <h1 className="mg-admin__title">Coaches</h1>
      <p className="mg-admin__note">
        PT: título profissional de técnico de exercício físico. BR: CREF. Pendente ou recusado não convida alunos; recusado mantém os alunos que já tem.
        O módulo liga-se em Funcionalidades → Módulo Coach.
      </p>
      {planRequests.length > 0 && (
        <GlassCard title={`Pedidos de plano pago (${planRequests.length})`}>
          <AdminCoachPlanRequests requests={planRequests} />
        </GlassCard>
      )}
      <GlassCard title="Convidar coach">
        <p className="mg-admin__note">
          Um link por pessoa, que só funciona uma vez. O nome aparece na página do convite. Criar conta ou entrar a partir dela já é
          aceitar: a seguir vêm o perfil de coach e o documento profissional; o pedido aparece na fila abaixo para aprovares (recebes um aviso). Começa com tudo ativo: beta, plano pago de coach e Premium da conta.
        </p>
        <AdminCoachSignupLinks
          invites={signups.map((s) => ({
            id: s.id,
            name: s.inviteeName,
            note: s.note,
            url: `${appUrl()}/coach-join/${s.token}`,
            open: !s.usedAt && !s.revokedAt,
            state: s.revokedAt
              ? `Revogado em ${when(s.revokedAt)}`
              : s.usedAt
                ? `Usado por ${s.usedBy ? `${s.usedBy.name} (${s.usedBy.email})` : 'conta apagada'} em ${when(s.usedAt)}`
                : `Por usar · criado em ${when(s.createdAt)}`,
          }))}
        />
      </GlassCard>
      <GlassCard title="Acrescentar coach (conta que já existe)">
        <AdminCoachAdd />
      </GlassCard>
      <GlassCard title={`Fila (${pendingCount} pendente${pendingCount === 1 ? '' : 's'})`}>
        {coaches.length ? (
          <ul className="mg-program-list">
            {coaches.map((c) => (
              <AdminCoachRow key={c.userId} coach={c} />
            ))}
          </ul>
        ) : (
          <p className="mg-admin__note">Ainda não há coaches.</p>
        )}
      </GlassCard>
    </>
  );
}
