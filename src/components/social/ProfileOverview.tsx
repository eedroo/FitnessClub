import Image from 'next/image';
import Link from '@/components/ui/Link';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import type { AppLocale } from '@/i18n/locales';
import { exerciseName, type ExerciseNames } from '@/lib/fitness/library';
import { getPostsBy } from '@/lib/social/server';
import type { Relationship } from '@/lib/social/rules';
import { getGamification, getStrengthLevels } from '@/lib/gamification/server';
import { levelArtHasNumber, levelFrame, tierArt } from '@/lib/gamification/art';
import type { StrengthTier as StrengthTierId } from '@/lib/gamification/strength';
import { Share2 } from 'lucide-react';
import { formatDayMonth, fromDbDate } from '@/lib/dates';
import { Avatar } from './Avatar';
import { PostCard } from './PostCard';
import { ProfileActions } from './ProfileActions';
import { StrengthTier } from '@/components/gamification/StrengthTier';
import { BadgeGrid } from '@/components/gamification/BadgeGrid';
import { ProfileTabs } from './ProfileTabs';
import { ShareLevelsToggle } from './ShareLevelsToggle';

/**
 * Um perfil (o meu no "Eu" ou o de outra pessoa): cabeçalho (avatar, @, bio, nível, amigos, barra de XP, editar ou
 * acções de amizade) e, a seguir, separadores: Corpo (só no "Eu") · Publicações · Conquistas (resumo, emblemas e vitórias) · Força (os
 * meus sempre; os dos outros só se os mostrarem).
 */
export async function ProfileOverview({
  viewerId,
  profile,
  rel,
  friendshipId,
  friendsCount,
  locale,
  children,
  photos,
  initialTab,
}: {
  viewerId: string;
  profile: { userId: string; handle: string; displayName: string; bio: string | null; shareLevels: boolean; avatarUrl?: string | null };
  rel: Relationship;
  friendshipId: string | null;
  friendsCount: number;
  locale: AppLocale;
  /** Conteúdo entre o perfil e as publicações (no "Eu": o corpo). */
  children?: React.ReactNode;
  /** No "Eu": fotos de acompanhamento e comparação. */
  photos?: React.ReactNode;
  initialTab?: string;
}) {
  const [t, tg, te, tps] = await Promise.all([getTranslations('social'), getTranslations('game'), getTranslations('social.edit'), getTranslations('social.profileStats')]);
  const self = rel === 'self';
  const [game, posts, strength, wins, tr, ts] = await Promise.all([
    getGamification(profile.userId),
    rel === 'blocked' ? Promise.resolve([]) : getPostsBy(viewerId, profile.userId),
    (self || profile.shareLevels) && rel !== 'blocked' ? getStrengthLevels(profile.userId) : Promise.resolve(null),
    rel === 'blocked' ? Promise.resolve([]) : db.leagueResult.findMany({ where: { userId: profile.userId }, orderBy: { weekStart: 'desc' }, take: 12 }),
    getTranslations('ranking'),
    getTranslations('social.share'),
  ]);
  const earned = game.badges.filter((b) => b.earnedOn);
  // Força: de Diamante a Bronze; no mesmo nível, primeiro quem está mais perto do seguinte.
  const TIER_ORDER = ['diamond', 'platinum', 'gold', 'silver', 'bronze'];
  const tiers = (strength?.levels.filter((l) => l.tier) ?? []).sort((a, b) => TIER_ORDER.indexOf(a.tier!) - TIER_ORDER.indexOf(b.tier!) || b.progress - a.progress);
  const names = tiers.length
    ? new Map((await db.exercise.findMany({ where: { id: { in: tiers.map((l) => l.exerciseId) } }, select: { id: true, names: true } })).map((e) => [e.id, exerciseName(e.names as ExerciseNames, locale)]))
    : new Map<string, string>();
  return (
    <>
      <section className="mg-profile-head">
        <Avatar name={profile.displayName} url={profile.avatarUrl ?? null} size={72} level={game.summary.level} />
        <div className="mg-profile-head__text">
          <p className="mg-profile-head__name">{profile.displayName}</p>
          <p className="mg-profile-head__handle">@{profile.handle}</p>
          {profile.bio && <p className="mg-profile-head__bio">{profile.bio}</p>}
          <Link href={self ? '/friends' : `/u/${profile.handle}`} className="mg-profile-head__meta">
            {t('friendsCount', { n: friendsCount })}
          </Link>
        </div>
        <Link href={self ? '/achievements' : `/u/${profile.handle}`} className="mg-level__seal" aria-label={tg('level', { n: game.summary.level })}>
          <Image className="mg-level__frame" src={levelFrame(game.summary.level)} alt="" width={60} height={60} />
          {!levelArtHasNumber(game.summary.level) && <span className="mg-level__num">{game.summary.level}</span>}
        </Link>
      </section>
      {/* Barra de XP até ao próximo nível (como no cabeçalho de Treinos). */}
      {rel !== 'blocked' && (
        <Link href={self ? '/achievements' : `/u/${profile.handle}`} className="mg-profile-xp">
          <span className="mg-level__bar" role="progressbar" aria-valuemin={0} aria-valuemax={game.summary.span} aria-valuenow={game.summary.into} aria-label={tg('toNext')}>
            <span className="mg-level__fill" style={{ width: `${Math.round((game.summary.into / game.summary.span) * 100)}%` }} />
          </span>
          <span className="mg-level__meta">
            {tg('level', { n: game.summary.level })} · {tg('xpToNext', { into: game.summary.into, span: game.summary.span, next: game.summary.level + 1 })}
            {game.summary.weeks.current > 0 && ` · ${tg('streak', { n: game.summary.weeks.current })}`}
          </span>
        </Link>
      )}
      {self ? (
        <Link href="/feed/profile" className="mg-btn mg-btn--subtle mg-btn--block">
          {t('editProfile')}
        </Link>
      ) : (
        <ProfileActions userId={profile.userId} rel={rel} friendshipId={friendshipId} />
      )}
      {/* Separadores: Corpo (no "Eu") · Publicações · Conquistas (resumo, emblemas, vitórias) · Força. */}
      {rel === 'blocked' ? null : (
        <ProfileTabs
          initial={initialTab}
          panels={{
            ...(children ? { body: children } : {}),
            ...(photos ? { photos } : {}),
            posts: posts.length ? (
              posts.map((p) => <PostCard key={p.id} post={p} locale={locale} />)
            ) : (
              <p className="mg-notes__empty">{self ? t('noPostsMine') : rel === 'none' || rel === 'outgoing' ? t('onlyPublic') : t('noPosts')}</p>
            ),
            badges: (
              <>
                {/* Resumo (o mesmo das Conquistas): treinos feitos, séries, recordes e semanas cumpridas. */}
                <ul className="mg-profile-stats" aria-label={tps('label')}>
                  {(
                    [
                      ['sessions', game.summary.sessions],
                      ['sets', game.summary.sets],
                      ['prs', game.summary.prs],
                      ['weeks', game.summary.weeks.weeks.length],
                    ] as const
                  ).map(([key, n]) => (
                    <li key={key} className="mg-profile-stats__item">
                      <span className="mg-profile-stats__value">{new Intl.NumberFormat(locale).format(n)}</span>
                      <span className="mg-profile-stats__label">{tps(key, { n })}</span>
                    </li>
                  ))}
                </ul>
                {self || earned.length > 0 ? (
                  <BadgeGrid badges={self ? game.badges : earned} formatDate={(d) => formatDayMonth(d, locale)} share={self} />
                ) : (
                  <p className="mg-notes__empty">{t('noBadges')}</p>
                )}
                {/* Vitórias no ranking semanal (pódio de cada semana); as minhas com "Partilhar". */}
                {wins.length > 0 && (
                  <>
                    <h2 className="mg-body-section-title">{tr('wins')}</h2>
                    <ul className="mg-program-list">
                      {wins.map((w) => {
                        const week = fromDbDate(w.weekStart);
                        return (
                          <li key={w.id} className="mg-program-row">
                            <Image src={tierArt(w.league as StrengthTierId)} alt="" width={36} height={36} />
                            <span className="mg-program-row__text">
                              <span className="mg-program-row__name">{tr('winTitle', { rank: w.rank, name: tr(`leagues.${w.league}`) })}</span>
                              <span className="mg-program-row__meta">{tr('winMeta', { date: formatDayMonth(week, locale), xp: w.xp })}</span>
                            </span>
                            {self && (
                              <Link href={`/feed/new?share=league:${week}`} className="mg-share-link" aria-label={ts('short')}>
                                <Share2 size={18} aria-hidden="true" />
                              </Link>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
                {self && (
                  <Link href="/achievements" className="mg-btn mg-btn--subtle mg-btn--block">
                    {t('allAchievements')}
                  </Link>
                )}
              </>
            ),
            // Força: os meus níveis sempre; os dos outros só se os mostrarem.
            ...(self || tiers.length > 0
              ? {
                  strength: (
                    <>
                      {/* No meu perfil: escolher se a aba Força é pública. */}
                      {self && (
                        <>
                          <ShareLevelsToggle initial={profile.shareLevels} />
                          <p className="mg-notes__empty">{te('shareLevelsHint')}</p>
                        </>
                      )}
                      {tiers.length ? (
                    <ul className="mg-program-list">
                      {tiers.map((l) => (
                        <li key={l.exerciseId}>
                          <Link href={self ? `/exercises/${encodeURIComponent(l.exerciseId)}` : `/u/${profile.handle}`} className="mg-program-row">
                            <span className="mg-program-row__name">{names.get(l.exerciseId) ?? l.exerciseId}</span>
                            <StrengthTier tier={l.tier} />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mg-notes__empty">{tg('strength.empty')}</p>
                  )}
                    </>
                  ),
                }
              : {}),
          }}
        />
      )}
    </>
  );
}
