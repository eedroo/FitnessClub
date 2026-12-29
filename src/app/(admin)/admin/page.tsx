import { requireAdmin } from '@/lib/admin';
import { Flag, KeyRound, BadgeCheck, Sparkles, Lightbulb, LogOut, CircleCheck } from 'lucide-react';
import Link from '@/components/ui/Link';
import { getAdminMetrics } from '@/lib/metrics/server';
import { adminQueue, adminWeekRows } from '@/lib/admin/server';
import { deltaLabel, pointsLabel, queueRows, weekNumbers, type Compare } from '@/lib/admin/home';
import { BodyHeader } from '@/components/body/BodyHeader';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsRow';
import { ActivityBars } from '@/components/admin/ActivityBars';
import { AdminSwitchLink } from '@/components/admin/AdminSwitchLink';

const ICONS = { reports: Flag, passwords: KeyRound, coaches: BadgeCheck, plans: Sparkles, ideas: Lightbulb } as const;
const n = (v: number) => v.toLocaleString('pt-PT');

function Tile({ label, value, unit, delta }: { label: string; value: string; unit?: string; delta: { text: string; dir: 'up' | 'down' | 'same' } | null }) {
  return (
    <div className="mg-admin-tile">
      <span className="mg-admin-tile__label">{label}</span>
      <span className="mg-admin-tile__value mg-num">
        {value}
        {unit && <small> {unit}</small>}
      </span>
      {delta && <span className={`mg-admin-tile__delta mg-admin-tile__delta--${delta.dir}`}>{delta.text}</span>}
    </div>
  );
}

/**
 * R83 — Início do admin: «Por tratar» (denúncias, palavras-passe, coaches por verificar, pedidos de plano e ideias; só
 * as linhas com alguma coisa), os números dos últimos 7 dias contra os 7 anteriores (sem bots nem contas de teste) e
 * os ativos por dia. As métricas de antes estão em Mais › Números da app.
 */
export default async function AdminHomePage() {
  await requireAdmin();
  const now = new Date();
  const [queue, rows, metrics] = await Promise.all([adminQueue(), adminWeekRows(now), getAdminMetrics(now)]);
  const items = queueRows(queue, now);
  const total = items.reduce((s, r) => s + r.count, 0);
  const w = weekNumbers(rows.signups, rows.trainings, now);
  const days = metrics.activity.byDay;
  const tile = (c: Compare) => deltaLabel(c);
  return (
    <>
      <BodyHeader
        title="Início"
        settings={false}
        actions={
          <AdminSwitchLink to="app" className="mg-body-header__icon mg-admin-round">
            <LogOut size={20} strokeWidth={1.75} aria-hidden="true" />
            <span className="mg-visually-hidden">Voltar à app</span>
          </AdminSwitchLink>
        }
      />
      <SettingsGroup id="admin-queue" title={total ? `Por tratar · ${total}` : 'Por tratar'}>
        {items.length ? (
          items.map((r) => (
            <SettingsRow key={r.key} href={r.href} icon={ICONS[r.key]} label={r.label} hint={r.hint} value={<span className="mg-admin-count">{r.count}</span>} />
          ))
        ) : (
          <div className="mg-set-row mg-set-row--static mg-admin-done">
            <span className="mg-set-row__icon" aria-hidden="true">
              <CircleCheck size={18} strokeWidth={1.75} />
            </span>
            <span className="mg-set-row__text">
              <span className="mg-set-row__label">Tudo em dia</span>
              <span className="mg-set-row__hint">Sem denúncias, pedidos nem ideias por ver.</span>
            </span>
          </div>
        )}
      </SettingsGroup>

      <section className="mg-admin-week" aria-labelledby="admin-week-title">
        <div className="mg-admin-week__head">
          <h2 id="admin-week-title" className="mg-admin-week__title">
            Últimos 7 dias
          </h2>
          <Link href="/admin/metrics" className="mg-admin-week__link">
            Ver números
          </Link>
        </div>
        <div className="mg-admin-week__tiles">
          <Tile label="Contas novas" value={n(w.newAccounts.cur)} delta={tile(w.newAccounts)} />
          <Tile label="Treinaram" value={n(w.trained.cur)} unit={w.trained.cur === 1 ? 'pessoa' : 'pessoas'} delta={tile(w.trained)} />
          <Tile label="Treinos" value={n(w.workouts.cur)} delta={tile(w.workouts)} />
          <Tile
            label="Voltaram na 2.ª semana"
            value={w.returned.cur === null ? '–' : n(Math.round(w.returned.cur))}
            unit={w.returned.cur === null ? undefined : '%'}
            delta={pointsLabel(w.returned.cur, w.returned.prev)}
          />
        </div>
        <p className="mg-admin__note">
          Sem bots nem contas de teste. Treinar é uma sessão terminada com séries ou uma atividade. «Voltaram» são as {n(w.returned.curBase)} contas criadas há
          14 a 20 dias que treinaram entre o 7.º e o 13.º dia, contra as criadas na semana antes.
        </p>
      </section>

      <section className="mg-admin-card" aria-labelledby="admin-active-title">
        <h2 id="admin-active-title" className="mg-admin-card__title">
          Ativos por dia
        </h2>
        <ActivityBars days={days} />
        <p className="mg-admin__note">
          Hoje: {n(days[days.length - 1]?.count ?? 0)} · dias em UTC.
        </p>
      </section>
    </>
  );
}
