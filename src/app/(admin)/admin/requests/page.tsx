import { requireAdmin } from '@/lib/admin';
import Link from '@/components/ui/Link';
import type { FeatureRequestStatus } from '@prisma/client';
import { db } from '@/lib/db';
import { GlassCard } from '@/components/ui/GlassCard';
import { AdminRequestStatus } from '@/components/admin/AdminRequestStatus';
import { BodyHeader } from '@/components/body/BodyHeader';

const CATEGORY: Record<string, string> = { TRAINING: 'Treino', COACH: 'Coach', COMMUNITY: 'Comunidade', OTHER: 'Outro' };
const STATUS: Record<FeatureRequestStatus, string> = { NEW: 'Novos', PLANNED: 'Planeados', DONE: 'Feitos', DECLINED: 'Recusados' };

/** Pedidos de funcionalidade: quem pediu, categoria, texto e estado (novo, planeado, feito, recusado). Área interna, só PT-PT. */
export default async function AdminRequestsPage({ searchParams }: { searchParams: { status?: string } }) {
  await requireAdmin();
  const status = (Object.keys(STATUS) as FeatureRequestStatus[]).includes(searchParams.status as FeatureRequestStatus) ? (searchParams.status as FeatureRequestStatus) : 'NEW';
  const [rows, counts] = await Promise.all([
    db.featureRequest.findMany({
      where: { status },
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: { id: true, category: true, text: true, status: true, fromCoach: true, createdAt: true, user: { select: { email: true, name: true } } },
    }),
    db.featureRequest.groupBy({ by: ['status'], _count: { _all: true } }),
  ]);
  const count = (s: FeatureRequestStatus) => counts.find((c) => c.status === s)?._count._all ?? 0;
  return (
    <>
      <BodyHeader title="Ideias das pessoas" backHref="/admin/more" backLabel="Mais" />
      <div className="mg-form__row">
        {(Object.keys(STATUS) as FeatureRequestStatus[]).map((s) => (
          <Link key={s} href={`/admin/requests?status=${s}`} replace className={s === status ? 'mg-coach-chips__chip mg-coach-chips__chip--on' : 'mg-coach-chips__chip'}>
            {STATUS[s]} ({count(s)})
          </Link>
        ))}
      </div>
      {!rows.length && <p className="mg-admin__note">Nada neste estado.</p>}
      {rows.map((r) => (
        <GlassCard key={r.id} title={`${CATEGORY[r.category] ?? r.category}${r.fromCoach ? ' · da área do coach' : ''}`}>
          <p className="mg-admin__note">
            {r.user.name ?? '—'} · {r.user.email} · {r.createdAt.toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon' })}
          </p>
          <p className="mg-admin-request__text">{r.text}</p>
          <AdminRequestStatus id={r.id} status={r.status} />
        </GlassCard>
      ))}
    </>
  );
}
