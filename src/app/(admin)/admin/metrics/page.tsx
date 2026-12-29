import Link from '@/components/ui/Link';
import { db } from '@/lib/db';
import { getAdminMetrics } from '@/lib/metrics/server';
import { GlassCard } from '@/components/ui/GlassCard';
import { MetricCard } from '@/components/admin/MetricCard';
import { ActivityBars } from '@/components/admin/ActivityBars';
import { BodyHeader } from '@/components/body/BodyHeader';

/** Números da app (antes era a página inicial do admin): métricas de produto, a pedido, só totais. R83: os pedidos por tratar passaram para o Início. */
export default async function AdminMetricsPage() {
  const [m, requests, passwords, coachPlans] = await Promise.all([
    getAdminMetrics(),
    db.user.count({ where: { premiumRequestedAt: { not: null }, plan: 'FREE' } }),
    db.passwordResetRequest.count({ where: { resolvedAt: null } }),
    db.coachProfile.count({ where: { paidRequestedAt: { not: null } } }),
  ]);
  const n = (v: number) => v.toLocaleString('pt-PT');
  return (
    <>
      <BodyHeader title="Números da app" backHref="/admin/more" backLabel="Mais" />
      <p className="mg-admin__note">Dias em UTC.</p>
      {requests > 0 && (
        <p className="mg-admin__note">
          <Link href="/admin/users">
            {requests} {requests === 1 ? 'pedido' : 'pedidos'} de Premium por tratar
          </Link>
        </p>
      )}

      {coachPlans > 0 && (
        <p className="mg-admin__note">
          <Link href="/admin/coaches">
            {coachPlans} {coachPlans === 1 ? 'pedido' : 'pedidos'} de plano pago de coach por tratar
          </Link>
        </p>
      )}

      {passwords > 0 && (
        <p className="mg-admin__note">
          <Link href="/admin/passwords">
            {passwords} {passwords === 1 ? 'pedido' : 'pedidos'} de nova palavra-passe por tratar
          </Link>
        </p>
      )}

      <GlassCard title="Utilizadores">
        <div className="mg-admin__tiles">
          <MetricCard value={n(m.users.total)} label="Contas" />
          <MetricCard value={n(m.users.new7)} label="Novos em 7 dias" />
          <MetricCard value={n(m.users.new30)} label="Novos em 30 dias" />
          <MetricCard value={n(m.users.premium)} label="Premium" />
        </div>
      </GlassCard>

      <GlassCard title="Atividade">
        <div className="mg-admin__tiles">
          <MetricCard value={n(m.activity.dau)} label="DAU" hint="hoje" />
          <MetricCard value={n(m.activity.wau)} label="WAU" hint="7 dias" />
          <MetricCard value={n(m.activity.mau)} label="MAU" hint="30 dias" />
          <MetricCard value={`${Math.round(m.activity.stickiness * 100)}%`} label="Stickiness" hint="DAU / MAU" />
        </div>
        <ActivityBars days={m.activity.byDay} />
      </GlassCard>

    </>
  );
}
