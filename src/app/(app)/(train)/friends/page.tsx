import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { getTranslations } from 'next-intl/server';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { bodyPage } from '@/lib/fitness/page';
import { ensureProfile, getFriendsPage, searchWithState } from '@/lib/social/server';
import { byName } from '@/lib/social/friend-state';
import { BodyHeader } from '@/components/body/BodyHeader';
import { Avatar } from '@/components/social/Avatar';
import { FriendRequestButtons } from '@/components/social/FriendRequestRow';
import { FriendSearch } from '@/components/social/FriendSearch';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('social');
  return { title: t('friends') };
}

/**
 * R69 — Amigos: pesquisa por nome ou @ (resultados enquanto se escreve; `?q=` também sem JavaScript), pedidos
 * recebidos com Aceitar e Recusar, amigos por ordem alfabética e os pedidos enviados fechados no fim.
 */
export default async function FriendsPage({ searchParams }: { searchParams: { q?: string } }) {
  const { userId } = await bodyPage();
  await ensureProfile(userId);
  const q = (searchParams.q ?? '').slice(0, 40);
  const [t, tf, data, found] = await Promise.all([getTranslations('social'), getTranslations('social.friendsPage'), getFriendsPage(userId), q.trim().replace(/^@/, '').length >= 2 ? searchWithState(userId, q) : Promise.resolve([])]);
  const friends = byName(data.friends);
  const who = (p: { handle: string; displayName: string; avatarUrl: string | null }) => (
    <Link href={`/u/${p.handle}`} className="mg-friends__who">
      <Avatar name={p.displayName} url={p.avatarUrl} size={40} />
      <span className="mg-friends__text">
        <span className="mg-friends__name">{p.displayName}</span>
        <span className="mg-friends__handle">@{p.handle}</span>
      </span>
    </Link>
  );
  return (
    <>
      <BodyHeader title={t('friends')} backHref="/feed" backLabel={t('feed')} />
      <div className="mg-body-shell__main mg-friends">
        <p className="mg-friends__count">{tf('count', { n: friends.length })}</p>
        <FriendSearch initialQ={q} initial={found} highlight={!friends.length && !data.incoming.length}>
          {data.incoming.length > 0 && (
            <section className="mg-todo-group mg-friends__card" aria-labelledby="fr-requests">
              <h2 id="fr-requests" className="mg-todo-group__title">
                {t('requests')} <span className="mg-todo-group__count">{data.incoming.length}</span>
              </h2>
              <ul className="mg-friends__list">
                {data.incoming.map((p) => (
                  <li key={p.id} className="mg-friends__row mg-friends__row--request">
                    {who(p)}
                    <FriendRequestButtons friendshipId={p.id} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          {friends.length ? (
            <section className="mg-todo-group mg-friends__card" aria-labelledby="fr-list">
              <h2 id="fr-list" className="mg-todo-group__title">
                {tf('yours')}
              </h2>
              <ul className="mg-friends__list">
                {friends.map((p) => (
                  <li key={p.id} className="mg-friends__row">
                    {who(p)}
                    <ChevronRight size={18} className="mg-friends__chevron" aria-hidden="true" />
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <p className="mg-coach-hint">{tf('none')}</p>
          )}
          {data.outgoing.length > 0 && (
            <details className="mg-guide mg-guide--collapsible">
              <summary className="mg-guide__summary">
                <span>{tf('sentTitle')}</span>
                <span className="mg-guide__summary-meta">{data.outgoing.length}</span>
                <ChevronDown size={18} className="mg-guide__chevron" aria-hidden="true" />
              </summary>
              <ul className="mg-friends__list mg-friends__sent">
                {data.outgoing.map((p) => (
                  <li key={p.id} className="mg-friends__row">
                    {who(p)}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </FriendSearch>
      </div>
    </>
  );
}
