import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { getTranslations } from 'next-intl/server';
import { Bell, Plus } from 'lucide-react';
import { getLeagueBoard } from '@/lib/social/ranking';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { ensureProfile, getFeed, unreadNotices } from '@/lib/social/server';
import { BodyHeader } from '@/components/body/BodyHeader';
import { PostCard } from '@/components/social/PostCard';
import { LeagueCard } from '@/components/social/LeagueCard';
import { FeedCommunity } from '@/components/social/FeedCommunity';
import { ModerationNotice } from '@/components/social/ModerationNotice';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('social');
  return { title: t('feed') };
}

/**
 * Feed (R46): topo só com o título, os avisos (avisos por ver + pedidos de amizade num só contador) e o «+»; o seletor
 * Todos · Amigos · Comunidade logo por baixo. Todos e Amigos: o ranking compacto e as publicações. Comunidade: ranking
 * aberto, amigos, o próximo treino marcado e grupos (`FeedCommunity`). As definições ficam no Eu.
 */
export default async function FeedPage({ searchParams }: { searchParams: { scope?: string; before?: string } }) {
  const { userId, locale } = await bodyPage();
  const [t] = await Promise.all([getTranslations('social'), ensureProfile(userId)]);
  const scope = searchParams.scope === 'friends' ? 'friends' : searchParams.scope === 'community' ? 'community' : 'all';
  const before = searchParams.before && !Number.isNaN(Date.parse(searchParams.before)) ? new Date(searchParams.before) : undefined;
  const [posts, unread, pending, board] = await Promise.all([
    scope === 'community' ? Promise.resolve([]) : getFeed(userId, { scope, before }),
    unreadNotices(userId),
    db.friendship.count({ where: { addresseeId: userId, status: 'PENDING' } }),
    before ? null : getLeagueBoard(userId),
  ]);
  const last = posts[posts.length - 1];
  const alerts = unread + pending;
  const tabs = [
    ['all', '/feed'],
    ['friends', '/feed?scope=friends'],
    ['community', '/feed?scope=community'],
  ] as const;

  return (
    <>
      <BodyHeader
        title={t('feed')}
        settings={false}
        actions={
          <>
            <Link href="/feed/notices" className="mg-feed-bar__icon" aria-label={alerts ? t('alerts', { n: alerts }) : t('notices.title')}>
              <Bell size={22} strokeWidth={1.75} aria-hidden="true" />
              {alerts > 0 && <span className="mg-feed-bar__count">{alerts > 99 ? '99+' : alerts}</span>}
            </Link>
            <Link href="/feed/new" className="mg-feed-bar__icon mg-feed-bar__icon--new" aria-label={t('composer.title')}>
              <Plus size={22} strokeWidth={2} aria-hidden="true" />
            </Link>
          </>
        }
      />
      <div className="mg-body-shell__main">
        <ModerationNotice userId={userId} locale={locale} />
        <nav className="mg-feed-scope" aria-label={t('scope.label')}>
          {tabs.map(([key, href]) => (
            <Link key={key} href={href} replace aria-current={scope === key ? 'page' : undefined} className={scope === key ? 'mg-feed-scope__tab mg-feed-scope__tab--on' : 'mg-feed-scope__tab'}>
              {t(`scope.${key}`)}
            </Link>
          ))}
        </nav>
        {scope === 'community' ? (
          board && <FeedCommunity userId={userId} board={board} locale={locale} />
        ) : (
          <>
            {/* Ranking da semana: a liga e a posição de quem vê (só na primeira página). */}
            {board && <LeagueCard board={board} />}
            {posts.length ? posts.map((p) => <PostCard key={p.id} post={p} locale={locale} />) : <p className="mg-body-empty">{t('empty')}</p>}
            {posts.length === 30 && last && (
              <Link href={`/feed?${scope === 'friends' ? 'scope=friends&' : ''}before=${encodeURIComponent(last.createdAt)}`} className="mg-btn mg-btn--subtle mg-btn--block">
                {t('more')}
              </Link>
            )}
          </>
        )}
      </div>
    </>
  );
}
