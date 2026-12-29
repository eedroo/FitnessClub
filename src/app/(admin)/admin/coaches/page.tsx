import { ChevronRight, History, Link2, Plus } from 'lucide-react';
import Link from '@/components/ui/Link';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/admin';
import { mediaUrl } from '@/lib/media/private-server';
import { appUrl } from '@/lib/env';
import { daysAgo } from '@/lib/admin/home';
import { BodyHeader } from '@/components/body/BodyHeader';
import { SettingsGroup } from '@/components/settings/SettingsRow';
import { Avatar } from '@/components/social/Avatar';
import { AdminCoachAdd, type AdminCoach } from '@/components/admin/AdminCoachRow';
import { AdminCoachReview } from '@/components/admin/AdminCoachReview';
import { AdminCoachPlanRequests } from '@/components/admin/AdminCoachPlanRequests';
import { AdminCoachSignupLinks, type AdminSignupInvite } from '@/components/admin/AdminCoachSignupLinks';
import { AdminSheetButton, AdminSheetRow } from '@/components/admin/AdminSheet';

const ICON = { size: 18, strokeWidth: 1.75 } as const;

/**
 * R83 — Coaches: quem espera verificação em cima (documento por link privado, «Aprovar» e «Recusar» com motivo), os
 * pedidos de plano pago, depois os verificados e os recusados; tocar num abre a página dele (vagas, beta, plano pago
 * e avançado). O «+» junta as duas formas de antes: link de convite e acrescentar pelo email. Convites por usar,
 * usados e revogados.
 */
export default async function AdminCoachesPage() {
  await requireAdmin();
  const now = new Date();
  const rows = await db.coachProfile.findMany({
    orderBy: [{ submittedAt: 'desc' }],
    take: 200,
    select: {
      userId: true, country: true, bio: true, status: true, rejectReason: true, seats: true, beta: true, paid: true, pro: true, paidRequestedAt: true, documentId: true, submittedAt: true,
      user: {
        select: {
          name: true, email: true, lastActiveAt: true,
          socialProfile: { select: { displayName: true, avatarUrl: true } },
          _count: { select: { coachLinks: { where: { status: 'ACTIVE' } } } },
        },
      },
    },
  });
  const pendingRows = rows.filter((r) => r.status === 'PENDING').sort((a, b) => (a.submittedAt?.getTime() ?? 0) - (b.submittedAt?.getTime() ?? 0));
  const docs = await db.mediaFile.findMany({ where: { id: { in: pendingRows.flatMap((r) => (r.documentId ? [r.documentId] : [])) } }, select: { id: true, name: true } });
  const docName = new Map(docs.map((d) => [d.id, d.name]));
  const pending: (AdminCoach & { waiting: string })[] = await Promise.all(
    pendingRows.map(async (r) => {
      const days = r.submittedAt ? daysAgo(r.submittedAt, now) : null;
      return {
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
        waiting: days === null ? 'Sem documento' : days === 0 ? 'Documento enviado hoje' : `Espera há ${days} ${days === 1 ? 'dia' : 'dias'}`,
      };
    }),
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
  const verified = rows.filter((r) => r.status === 'VERIFIED');
  const rejected = rows.filter((r) => r.status === 'REJECTED');
  // Convites para se tornar coach (R37): os mais recentes primeiro.
  const signups = await db.coachSignupInvite.findMany({
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: { id: true, token: true, note: true, inviteeName: true, createdAt: true, usedAt: true, revokedAt: true, usedBy: { select: { name: true, email: true } } },
  });
  const when = (d: Date) => d.toLocaleDateString('pt-PT', { timeZone: 'Europe/Lisbon' });
  const invites: AdminSignupInvite[] = signups.map((s) => ({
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
  }));
  const openInvites = invites.filter((i) => i.open);
  const closedInvites = invites.filter((i) => !i.open);
  const activeLabel = (d: Date | null) => {
    if (!d) return 'sem atividade';
    const n = daysAgo(d, now);
    return n === 0 ? 'ativo hoje' : n === 1 ? 'ativo ontem' : `parado há ${n} dias`;
  };
  const coachRow = (r: (typeof rows)[number]) => {
    const name = r.user.socialProfile?.displayName || r.user.name || '—';
    const n = r.user._count.coachLinks;
    const meta = r.status === 'REJECTED' ? `Recusado${r.rejectReason ? `: ${r.rejectReason}` : ''}` : `${n ? `${n} de ${r.seats} ${r.seats === 1 ? 'aluno' : 'alunos'}` : 'Sem alunos'}, ${activeLabel(r.user.lastActiveAt)}`;
    const badge = r.status === 'REJECTED' ? null : r.pro ? 'Avançado' : r.paid ? 'Pago' : r.beta ? 'Beta' : 'Grátis';
    return (
      <Link key={r.userId} href={`/admin/coaches/${r.userId}`} className="mg-set-row mg-admin-person">
        <Avatar name={name} url={r.user.socialProfile?.avatarUrl ?? null} size={40} />
        <span className="mg-set-row__text">
          <span className="mg-set-row__label">{name}</span>
          <span className="mg-set-row__hint">{meta}</span>
        </span>
        {badge && <span className="mg-admin-badge">{badge}</span>}
        <ChevronRight className="mg-set-row__chevron" {...ICON} aria-hidden="true" />
      </Link>
    );
  };
  return (
    <>
      <BodyHeader
        title="Coaches"
        settings={false}
        actions={
          <AdminSheetButton icon={<Plus size={22} strokeWidth={1.75} />} label="Convidar ou acrescentar coach" title="Novo coach">
            <section className="mg-admin-sheet__section">
              <h3 className="mg-admin-sheet__title">Link de convite</h3>
              <p className="mg-admin__note">
                Um link por pessoa, que só funciona uma vez. O nome aparece na página do convite. Criar conta ou entrar a partir dela já é aceitar: a seguir vêm
                o perfil de coach e o documento profissional; o pedido aparece aqui para aprovares (recebes um aviso). Começa com tudo ativo: beta, plano pago de
                coach e Premium da conta.
              </p>
              <AdminCoachSignupLinks invites={[]} mode="create" />
            </section>
            <section className="mg-admin-sheet__section">
              <h3 className="mg-admin-sheet__title">Conta que já existe</h3>
              <AdminCoachAdd />
            </section>
          </AdminSheetButton>
        }
      />
      <p className="mg-admin-sub">
        {verified.length} {verified.length === 1 ? 'verificado' : 'verificados'}, {pending.length} por verificar
      </p>

      {pending.length > 0 && (
        <section className="mg-admin-reviews" aria-label="Por verificar">
          {pending.map((c) => (
            <AdminCoachReview key={c.userId} coach={c} waiting={c.waiting} />
          ))}
        </section>
      )}

      {planRequests.length > 0 && (
        <SettingsGroup id="plans" title={`Pedidos de plano pago · ${planRequests.length}`}>
          <div className="mg-set-group__pad">
            <AdminCoachPlanRequests requests={planRequests} />
          </div>
        </SettingsGroup>
      )}

      <SettingsGroup id="verified" title="Verificados">
        {verified.length ? verified.map(coachRow) : <p className="mg-admin-empty">Ainda não há coaches verificados.</p>}
      </SettingsGroup>

      {rejected.length > 0 && (
        <SettingsGroup id="rejected" title="Recusados">
          {rejected.map(coachRow)}
        </SettingsGroup>
      )}

      <SettingsGroup id="invites" title="Convites">
        <AdminSheetRow icon={<Link2 {...ICON} />} label="Por usar" value={openInvites.length} title="Convites por usar">
          <AdminCoachSignupLinks invites={openInvites} mode="list" />
        </AdminSheetRow>
        <AdminSheetRow icon={<History {...ICON} />} label="Usados e revogados" value={closedInvites.length} title="Convites usados e revogados">
          <AdminCoachSignupLinks invites={closedInvites} mode="list" />
        </AdminSheetRow>
      </SettingsGroup>

      <p className="mg-admin__note">
        PT: título profissional de técnico de exercício físico. BR: CREF. Pendente ou recusado não convida alunos; recusado mantém os alunos que já tem. O
        módulo liga-se em Mais › Funcionalidades › Módulo Coach.
      </p>
    </>
  );
}
