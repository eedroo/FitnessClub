import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/admin';
import { mediaUrl } from '@/lib/media/private-server';
import { BodyHeader } from '@/components/body/BodyHeader';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsRow';
import { AdminCoachRow } from '@/components/admin/AdminCoachRow';
import { UserRound } from 'lucide-react';

/**
 * R83 — Um coach: o cartão de sempre (estado, documento, aprovar ou recusar com motivo, vagas, beta, plano pago e
 * avançado) e a ligação à ficha da pessoa.
 */
export default async function AdminCoachPage({ params }: { params: { id: string } }) {
  await requireAdmin();
  const r = await db.coachProfile.findUnique({
    where: { userId: params.id },
    select: {
      userId: true, country: true, bio: true, status: true, rejectReason: true, seats: true, beta: true, paid: true, pro: true, documentId: true, submittedAt: true,
      user: { select: { name: true, email: true, socialProfile: { select: { displayName: true } }, _count: { select: { coachLinks: { where: { status: 'ACTIVE' } } } } } },
    },
  });
  if (!r) notFound();
  const doc = r.documentId ? await db.mediaFile.findUnique({ where: { id: r.documentId }, select: { name: true } }) : null;
  const name = r.user.socialProfile?.displayName || r.user.name || '—';
  return (
    <>
      <BodyHeader title={name} backHref="/admin/coaches" backLabel="Coaches" />
      <SettingsGroup id="coach">
        <ul className="mg-set-group__pad mg-admin-coach">
          <AdminCoachRow
            coach={{
              userId: r.userId,
              name,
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
              documentName: doc?.name ?? null,
              submittedAt: r.submittedAt ? r.submittedAt.toLocaleDateString('pt-PT', { timeZone: 'Europe/Lisbon' }) : null,
            }}
          />
        </ul>
      </SettingsGroup>
      <SettingsGroup id="person">
        <SettingsRow href={`/admin/users/${r.userId}`} icon={UserRound} label="Ficha da pessoa" hint="Plano, funcionalidades, IA e conta" />
      </SettingsGroup>
    </>
  );
}
