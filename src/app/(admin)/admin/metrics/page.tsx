import { requireAdmin } from '@/lib/admin';
import Link from '@/components/ui/Link';
import { db } from '@/lib/db';
import { getAdminMetrics } from '@/lib/metrics/server';
import { GlassCard } from '@/components/ui/GlassCard';
import { MetricCard } from '@/components/admin/MetricCard';
import { ActivityBars } from '@/components/admin/ActivityBars';
import { BodyHeader } from '@/components/body/BodyHeader';
import { Info } from 'lucide-react';
import { adminNumbers } from '@/lib/admin/numbers-server';
import { FUNNEL_LABEL, worstPhrase, FUNNEL_MIN, type CohortRow } from '@/lib/admin/numbers';
import { formatTimeInTz } from '@/lib/dates';

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const shortDay = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;

/** Célula de «Quem volta»: a cor acompanha a percentagem; o traço é uma semana por acabar. */
function CohortCell({ v, label }: { v: number | null; label: string }) {
  if (v == null)
    return (
      <td className="mg-admin-cohort__cell mg-admin-cohort__cell--open" aria-label={`${label}: por acabar`}>
        –
      </td>
    );
  return (
    <td className={`mg-admin-cohort__cell${v >= 60 ? ' mg-admin-cohort__cell--strong' : ''}`} style={{ ['--p' as string]: `${Math.max(8, v)}%` }}>
      {v} %
    </td>
  );
}

/** Números da app (antes era a página inicial do admin): métricas de produto, a pedido, só totais. R83: os pedidos por tratar passaram para o Início. */
export default async function AdminMetricsPage() {
  await requireAdmin();
  const [m, requests, passwords, coachPlans, nums] = await Promise.all([
    getAdminMetrics(),
    db.user.count({ where: { premiumRequestedAt: { not: null }, plan: 'FREE' } }),
    db.passwordResetRequest.count({ where: { resolvedAt: null } }),
    db.coachProfile.count({ where: { paidRequestedAt: { not: null } } }),
    adminNumbers(),
  ]);
  const f = nums.funnel;
  const rows: CohortRow[] = nums.cohorts;
  const n = (v: number) => v.toLocaleString('pt-PT');
  return (
    <>
      <BodyHeader title="Números" backHref="/admin/more" backLabel="Mais" />
      <p className="mg-admin-sub mg-admin__note">
        Sem bots nem contas de teste. Calculado às {formatTimeInTz(nums.computedAt, 'Europe/Lisbon')}; atualiza de hora a hora.
      </p>

      <section className="mg-admin-panel" aria-labelledby="funnel-title">
        <h2 id="funnel-title" className="mg-admin-panel__title">
          Do registo ao hábito
        </h2>
        <p className="mg-admin-panel__sub">Contas criadas entre 30 e 60 dias atrás.</p>
        <ul className="mg-admin-funnel">
          {f.steps.map((st) => (
            <li key={st.key} className="mg-admin-funnel__row">
              <span className="mg-admin-funnel__label">{FUNNEL_LABEL[st.key]}</span>
              <span className="mg-admin-funnel__value mg-num">
                <strong>{st.count}</strong> {st.pct} %
              </span>
              <span className="mg-admin-funnel__bar" aria-hidden>
                <span style={{ width: `${st.pct}%` }} />
              </span>
            </li>
          ))}
        </ul>
        <p className="mg-admin-panel__note">
          <Info size={16} aria-hidden />
          <span>
            {worstPhrase(f)}
            {f.total > 0 && f.few && ` Com menos de ${FUNNEL_MIN} contas, estes números ainda dizem pouco.`}
          </span>
        </p>
      </section>

      <section className="mg-admin-panel" aria-labelledby="cohort-title">
        <h2 id="cohort-title" className="mg-admin-panel__title">
          Quem volta
        </h2>
        <p className="mg-admin-panel__sub">
          Pessoas que treinaram, por semana de registo. 1.ª semana: dias 0 a 6 depois do registo; 2.ª: 7 a 13; 4.ª: 21 a 27. O traço é
          uma semana que ainda não acabou para todas as pessoas do grupo.
        </p>
        <div className="mg-admin-cohort__wrap">
          <table className="mg-admin-cohort">
            <thead>
              <tr>
                <th scope="col">Semana</th>
                <th scope="col">Novas</th>
                <th scope="col">1.ª</th>
                <th scope="col">2.ª</th>
                <th scope="col">4.ª</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.week}>
                  <th scope="row">{shortDay(r.week)}</th>
                  <td className="mg-num">{r.size}</td>
                  <CohortCell v={r.w1} label="1.ª semana" />
                  <CohortCell v={r.w2} label="2.ª semana" />
                  <CohortCell v={r.w4} label="4.ª semana" />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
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
        <dl className="mg-admin-explain">
          <dt>DAU</dt>
          <dd>Pessoas diferentes que abriram a app hoje.</dd>
          <dt>WAU</dt>
          <dd>Pessoas diferentes que a abriram nos últimos 7 dias.</dd>
          <dt>MAU</dt>
          <dd>Pessoas diferentes que a abriram nos últimos 30 dias.</dd>
          <dt>Stickiness</dt>
          <dd>DAU a dividir por MAU: de quem usa a app num mês, que parte volta num dia qualquer. 20 % é bom; acima de 50 % é hábito diário.</dd>
        </dl>
        <p className="mg-admin__note">Aqui conta abrir a app (não só treinar). Dias em UTC.</p>
        <ActivityBars days={m.activity.byDay} />
      </GlassCard>

    </>
  );
}
