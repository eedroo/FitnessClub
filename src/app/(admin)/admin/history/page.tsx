import { requireAdmin } from '@/lib/admin';
import Link from '@/components/ui/Link';
import { db } from '@/lib/db';
import { adminHistory, HISTORY_PAGE } from '@/lib/admin/history-server';
import { actionLabel, changeLine, HISTORY_KEEP_DAYS } from '@/lib/admin/history';
import { BodyHeader } from '@/components/body/BodyHeader';

const when = (d: Date) => d.toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

/**
 * R85 — Histórico do admin: quem fez o quê, a quem, quando, e o valor antes e depois. Sem palavras-passe, ligações de
 * recuperação nem textos privados. `?user=` filtra pela ficha da pessoa. Fica 12 meses.
 */
export default async function AdminHistoryPage({ searchParams }: { searchParams: { user?: string; page?: string } }) {
  await requireAdmin();
  const userId = typeof searchParams.user === 'string' && searchParams.user.length <= 191 ? searchParams.user : undefined;
  const page = Math.max(1, Number.parseInt(searchParams.page ?? '1', 10) || 1);
  const [h, who] = await Promise.all([
    adminHistory({ userId, page }),
    userId ? db.user.findUnique({ where: { id: userId }, select: { name: true, socialProfile: { select: { handle: true } } } }) : null,
  ]);
  const href = (p: number) => `/admin/history?${new URLSearchParams({ ...(userId && { user: userId }), ...(p > 1 && { page: String(p) }) })}`;
  return (
    <>
      <BodyHeader
        title="Histórico do admin"
        backHref={userId ? `/admin/users/${userId}` : '/admin/more'}
        backLabel={userId ? (who?.name ?? 'Ficha') : 'Mais'}
      />
      <p className="mg-admin-sub">
        {userId ? `Tudo o que o admin fez com ${who?.name ?? 'esta pessoa'}. ` : ''}
        {h.total.toLocaleString('pt-PT')} {h.total === 1 ? 'registo' : 'registos'}, guardados {HISTORY_KEEP_DAYS / 30 | 0} meses.
      </p>
      {!h.rows.length && <p className="mg-admin__note">Ainda sem registos.</p>}
      <ol className="mg-admin-history">
        {h.rows.map((r) => {
          const change = changeLine(r.before, r.after);
          return (
            <li key={r.id} className="mg-admin-history__row">
              <span className="mg-admin-history__what">{actionLabel(r.action)}</span>
              {r.targetUserId && !userId ? (
                <Link className="mg-admin-history__who" href={`/admin/users/${r.targetUserId}`}>
                  {r.targetLabel ?? 'Pessoa'}
                </Link>
              ) : (
                r.targetLabel && !userId && <span className="mg-admin-history__who">{r.targetLabel}</span>
              )}
              {change && <span className="mg-admin-history__change">{change}</span>}
              <span className="mg-admin-history__meta">
                {r.adminName ?? 'Admin'} · {when(r.createdAt)}
              </span>
            </li>
          );
        })}
      </ol>
      {h.pages > 1 && (
        <nav className="mg-admin-pager" aria-label="Páginas">
          {page > 1 ? (
            <Link href={href(page - 1)} className="mg-btn mg-btn--subtle">
              Mais recentes
            </Link>
          ) : (
            <span />
          )}
          <span className="mg-admin__note">
            Página {page} de {h.pages}
          </span>
          {page < h.pages ? (
            <Link href={href(page + 1)} className="mg-btn mg-btn--subtle">
              Mais antigos
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
      <p className="mg-admin-privacy">{HISTORY_PAGE} por página. Nunca guarda palavras-passe, ligações, emails nem textos privados.</p>
    </>
  );
}
