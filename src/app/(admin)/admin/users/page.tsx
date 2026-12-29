import { requireAdmin } from '@/lib/admin';
import { ChevronRight, PartyPopper, Search } from 'lucide-react';
import Link from '@/components/ui/Link';
import { db } from '@/lib/db';
import { BodyHeader } from '@/components/body/BodyHeader';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsRow';
import { Avatar } from '@/components/social/Avatar';
import { PremiumRequestActions } from '@/components/admin/PremiumRequestActions';
import { trainingStats } from '@/lib/admin/server';
import {
  PEOPLE_FILTERS, PEOPLE_FILTER_LABEL, parsePeopleFilter, parseQuery, peopleWhere, personBadge, personLine, type PeopleFilter,
} from '@/lib/admin/home';

const PAGE = 50;
const n = (v: number) => v.toLocaleString('pt-PT');

/**
 * R83 — Pessoas: pesquisa por nome, @ ou email; filtros (todas, novas em 7 dias, paradas há 14 dias ou mais, Premium);
 * 50 por página, sem bots. Os pedidos de Premium por tratar ficam no topo, como antes. «Quem treinou» abre a página de
 * sempre, com os parabéns. Nada dos treinos em detalhe nem do peso: só quantos e quando foi o último.
 */
export default async function AdminUsersPage({ searchParams }: { searchParams: { q?: string; page?: string; f?: string } }) {
  await requireAdmin();
  const now = new Date();
  const filter = parsePeopleFilter(searchParams.f);
  const query = parseQuery(searchParams.q);
  const page = Math.max(1, Number(searchParams.page) || 1);
  const where = peopleWhere(filter, query, now);
  const since48 = new Date(now.getTime() - 48 * 3_600_000);
  const [requests, count, users, trained48] = await Promise.all([
    db.user.findMany({
      where: { premiumRequestedAt: { not: null }, plan: 'FREE' },
      orderBy: { premiumRequestedAt: 'asc' },
      take: 100,
      select: { id: true, email: true, name: true, premiumRequestedAt: true },
    }),
    db.user.count({ where }),
    db.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * PAGE,
      take: PAGE,
      select: {
        id: true, email: true, name: true, createdAt: true,
        socialProfile: { select: { handle: true, displayName: true, avatarUrl: true } },
        coachProfile: { select: { status: true } },
        studentLinks: { where: { status: 'ACTIVE' }, select: { id: true }, take: 1 },
        proGrants: { where: { revokedAt: null, startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] }, select: { id: true }, take: 1 },
      },
    }),
    db.fitnessSession.groupBy({ by: ['userId'], where: { endedAt: { gte: since48 }, sets: { some: {} }, user: { isBot: false } } }),
  ]);
  const stats = await trainingStats(users.map((u) => u.id));
  const pages = Math.max(1, Math.ceil(count / PAGE));
  const href = (p: { f?: PeopleFilter; page?: number }) => {
    const params = new URLSearchParams();
    if (searchParams.q) params.set('q', searchParams.q);
    const f = p.f ?? filter;
    if (f !== 'all') params.set('f', f);
    if (p.page && p.page > 1) params.set('page', String(p.page));
    const s = params.toString();
    return `/admin/users${s ? `?${s}` : ''}`;
  };

  return (
    <>
      <BodyHeader title="Pessoas" settings={false} />
      <p className="mg-admin-sub">{n(count)} {count === 1 ? 'conta' : 'contas'}</p>

      <form className="mg-admin-find" action="/admin/users" role="search">
        <Search size={18} strokeWidth={1.75} aria-hidden="true" className="mg-admin-find__icon" />
        <label className="mg-visually-hidden" htmlFor="admin-q">
          Pesquisar por nome, @ ou email
        </label>
        <input id="admin-q" name="q" type="search" placeholder="Nome, @ ou email" defaultValue={searchParams.q ?? ''} className="mg-admin-find__input" />
        {filter !== 'all' && <input type="hidden" name="f" value={filter} />}
      </form>

      <nav className="mg-admin-chips" aria-label="Filtros">
        {PEOPLE_FILTERS.map((f) => (
          <Link key={f} href={href({ f })} replace className={f === filter ? 'mg-admin-chip mg-admin-chip--on' : 'mg-admin-chip'} aria-current={f === filter ? 'true' : undefined}>
            {PEOPLE_FILTER_LABEL[f]}
          </Link>
        ))}
      </nav>

      {requests.length > 0 && (
        <SettingsGroup id="premium" title={`Pedidos de Premium · ${requests.length}`}>
          <div className="mg-set-group__pad">
            <p className="mg-admin__note">Pedidos feitos no app («Quero o Premium»). Dar Premium avisa a pessoa por push.</p>
            {requests.map((r) => (
              <div key={r.id} className="mg-admin__request">
                <p className="mg-admin__note">
                  <Link href={`/admin/users/${r.id}`}>{r.email}</Link>
                  {r.name ? ` · ${r.name}` : ''} · {r.premiumRequestedAt!.toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon' })}
                </p>
                <PremiumRequestActions userId={r.id} />
              </div>
            ))}
          </div>
        </SettingsGroup>
      )}

      <SettingsGroup id="people">
        {users.length === 0 && <p className="mg-admin-empty">Ninguém com esta pesquisa.</p>}
        {users.map((u) => {
          const name = u.socialProfile?.displayName || u.name;
          const st = stats.get(u.id) ?? { workouts: 0, last: null };
          const badge = personBadge(
            { coach: u.coachProfile?.status === 'VERIFIED', premium: u.proGrants.length > 0 || u.studentLinks.length > 0, student: u.studentLinks.length > 0, createdAt: u.createdAt },
            now,
          );
          return (
            <Link key={u.id} href={`/admin/users/${u.id}`} className="mg-set-row mg-admin-person">
              <Avatar name={name} url={u.socialProfile?.avatarUrl ?? null} size={40} />
              <span className="mg-set-row__text">
                <span className="mg-set-row__label">{name}</span>
                <span className="mg-set-row__hint">{personLine({ createdAt: u.createdAt, lastTrainedAt: st.last, workouts: st.workouts }, now)}</span>
              </span>
              {badge && <span className="mg-admin-badge">{badge}</span>}
              <ChevronRight className="mg-set-row__chevron" size={18} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          );
        })}
      </SettingsGroup>

      {pages > 1 && (
        <nav className="mg-admin-pager" aria-label="Páginas">
          {page > 1 ? (
            <Link href={href({ page: page - 1 })} className="mg-btn mg-btn--subtle">
              Anterior
            </Link>
          ) : (
            <span />
          )}
          <span className="mg-admin__note">
            Página {page} de {pages}
          </span>
          {page < pages ? (
            <Link href={href({ page: page + 1 })} className="mg-btn mg-btn--subtle">
              Seguinte
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}

      <SettingsGroup id="trained">
        <SettingsRow href="/admin/trained" icon={PartyPopper} label="Quem treinou" hint={`${n(trained48.length)} ${trained48.length === 1 ? 'pessoa' : 'pessoas'} em 48 horas`} />
      </SettingsGroup>
    </>
  );
}
