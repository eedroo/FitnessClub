import Link from '@/components/ui/Link';
import { getTranslations } from 'next-intl/server';
import { ChevronRight, Flag, MapPin, Search } from 'lucide-react';
import { db } from '@/lib/db';
import type { LeagueBoard } from '@/lib/social/ranking';
import { getFriendsPage } from '@/lib/social/server';
import { listInvites } from '@/lib/social/invites-server';
import { LeagueCard } from './LeagueCard';
import { Avatar } from './Avatar';
import { FriendRequestButtons } from './FriendRequestRow';

/**
 * A vista Comunidade do Feed (R46): ranking aberto, amigos (pedidos por responder, procurar, ver todos), o próximo
 * treino marcado e os grupos. Cada bloco leva à página que já existe; aqui só há o resumo.
 */
export async function FeedCommunity({ userId, board, locale }: { userId: string; board: LeagueBoard; locale: string }) {
  const [t, ti, tg, friends, invites, groups, user] = await Promise.all([
    getTranslations('social.community'),
    getTranslations('invites'),
    getTranslations('groups'),
    getFriendsPage(userId),
    listInvites(userId),
    db.group.findMany({
      where: { members: { some: { userId } } },
      orderBy: { createdAt: 'desc' },
      take: 2,
      select: { id: true, name: true, goalKind: true, goalTarget: true, _count: { select: { members: true } } },
    }),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
  ]);
  // O próximo treino em que vou, que organizo ou para que fui convidado.
  const now = Date.now();
  const next = invites.find((i) => !i.canceled && new Date(i.startsAt).getTime() >= now && (i.mine || i.myStatus === 'GOING' || i.myStatus === 'INVITED' || i.myStatus === 'REQUESTED'));
  const when = new Intl.DateTimeFormat(locale, { weekday: 'long', hour: '2-digit', minute: '2-digit', timeZone: user?.timezone ?? 'Europe/Lisbon' });
  return (
    <>
      <LeagueCard board={board} open />

      <section className="mg-community-block" aria-labelledby="community-friends">
        <div className="mg-community-block__head">
          <h2 id="community-friends" className="mg-community-block__title">
            {t('friends')}
          </h2>
          <Link href="/friends" className="mg-community-block__more">
            {t('seeFriends', { n: friends.friends.length })}
          </Link>
        </div>
        {friends.incoming.slice(0, 3).map((p) => (
          <div key={p.id} className="mg-community-row">
            <Link href={`/u/${p.handle}`} className="mg-community-row__who">
              <Avatar name={p.displayName} url={p.avatarUrl} size={40} />
              <span className="mg-community-row__text">
                <span className="mg-community-row__name">{p.displayName}</span>
                <span className="mg-community-row__meta">{t('requestSent')}</span>
              </span>
            </Link>
            <FriendRequestButtons friendshipId={p.id} />
          </div>
        ))}
        {friends.incoming.length > 3 && (
          <Link href="/friends" className="mg-community-block__more">
            {t('moreRequests', { n: friends.incoming.length - 3 })}
          </Link>
        )}
        <Link href="/friends" className="mg-btn mg-btn--subtle mg-btn--block">
          <Search size={18} aria-hidden="true" /> {t('searchPeople')}
        </Link>
      </section>

      <section className="mg-community-block" aria-labelledby="community-invites">
        <div className="mg-community-block__head">
          <h2 id="community-invites" className="mg-community-block__title">
            {ti('title')}
          </h2>
          <Link href="/invites" className="mg-community-block__more">
            {t('seeAll')}
          </Link>
        </div>
        {next ? (
          <Link href={`/invites/${next.id}`} className="mg-community-row mg-community-row--link">
            <span className="mg-community-row__icon" aria-hidden="true">
              <MapPin size={20} />
            </span>
            <span className="mg-community-row__text">
              <span className="mg-community-row__name">{next.title}</span>
              <span className="mg-community-row__meta">
                {when.format(new Date(next.startsAt))} · {ti('going', { n: next.going })}
              </span>
            </span>
            <ChevronRight size={18} aria-hidden="true" />
          </Link>
        ) : (
          <>
            <p className="mg-community-block__empty">{t('noInvite')}</p>
            <Link href="/invites/new" className="mg-btn mg-btn--subtle mg-btn--block">
              {ti('new')}
            </Link>
          </>
        )}
      </section>

      <section className="mg-community-block" aria-labelledby="community-groups">
        <div className="mg-community-block__head">
          <h2 id="community-groups" className="mg-community-block__title">
            {tg('title')}
          </h2>
          <Link href="/groups" className="mg-community-block__more">
            {t('seeAll')}
          </Link>
        </div>
        {groups.length ? (
          groups.map((g) => (
            <Link key={g.id} href={`/groups/${g.id}`} className="mg-community-row mg-community-row--link">
              <span className="mg-community-row__icon" aria-hidden="true">
                <Flag size={20} />
              </span>
              <span className="mg-community-row__text">
                <span className="mg-community-row__name">{g.name}</span>
                <span className="mg-community-row__meta">
                  {tg('goalLine', { target: g.goalTarget, kind: tg(`goal.${g.goalKind}`) })} · {tg('members', { n: g._count.members })}
                </span>
              </span>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
          ))
        ) : (
          <>
            <p className="mg-community-block__empty">{tg('noneMine')}</p>
            <Link href="/groups" className="mg-btn mg-btn--subtle mg-btn--block">
              {t('findGroups')}
            </Link>
          </>
        )}
      </section>
    </>
  );
}
