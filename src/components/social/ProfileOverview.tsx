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
import { FramedAvatar } from './FramedAvatar';
import { VerifiedBadge } from '@/components/coach/VerifiedBadge';
import { EndLinkButton } from '@/components/coach/EndLinkButton';
import { TeamToggle } from '@/components/coach/TeamToggle';
import type { CoachPublic } from '@/lib/coach/public-profile';
import { profileHighlights } from '@/lib/gamification/highlights';
import { badgeArt } from '@/lib/gamification/art';

/**
 * Um perfil (R48: o mesmo modelo no Eu e nos outros). Topo: no Eu, a moldura (foto + nível), nome, @, amigos, bio,
 * barra de XP e semanas seguidas, «Editar perfil» e «O meu coach» (`coachSlot`); noutra pessoa, foto, nome (com o
 * visto se for coach verificado), @ e amigos (não são botões), o selo do nível, a bio, o botão da relação e os três
 * destaques. Separadores: no Eu, Evolução (`children`: peso, fotos, mapa — nunca no perfil público) · Conquistas (com a
 * Força) · Publicações; noutra pessoa, [Sobre] · Publicações · [Equipa] · Conquistas.
 */
export async function ProfileOverview({
  viewerId,
  profile,
  rel,
  friendshipId,
  friendsCount,
  locale,
  children,
  initialTab,
  coachSlot,
  coach = null,
}: {
  viewerId: string;
  profile: { userId: string; handle: string; displayName: string; bio: string | null; shareLevels: boolean; avatarUrl?: string | null };
  rel: Relationship;
  friendshipId: string | null;
  friendsCount: number;
  locale: AppLocale;
  /** Conteúdo entre o perfil e as publicações (no "Eu": o corpo). */
  children?: React.ReactNode;
  initialTab?: string;
  /** No Eu: «O meu coach», «Área do coach», «Tenho um código», conversas antigas. */
  coachSlot?: React.ReactNode;
  /** Coach verificado: Sobre e Equipa (cada um nulo para quem não os pode ver). */
  coach?: CoachPublic | null;
}) {
  const [t, tg, tps, tpt, tcp] = await Promise.all([
    getTranslations('social'),
    getTranslations('game'),
    getTranslations('social.profileStats'),
    getTranslations('social.profileTabs'),
    getTranslations('coach.profile'),
  ]);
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
  const highlights = !self && rel !== 'blocked' ? profileHighlights(game.badges, profile.shareLevels ? tiers : []) : [];
  const firstName = profile.displayName.split(/\s+/)[0] ?? profile.displayName;
  const achievements = (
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
      <section className="mg-profile-card">
        <div className="mg-profile-card__head">
          <h2 className="mg-profile-card__title">{tg('badgesTitle')}</h2>
          {self && (
            <Link href="/achievements?view=badges" className="mg-profile-card__link">
              {t('seeAllBadges')}
            </Link>
          )}
        </div>
        {self || earned.length > 0 ? (
          <BadgeGrid badges={self ? game.badges : earned} formatDate={(d) => formatDayMonth(d, locale)} share={self} />
        ) : (
          <p className="mg-notes__empty">{t('noBadges')}</p>
        )}
      </section>
      {/* Força: a minha sempre (com o botão para a mostrar); a dos outros só se a mostrarem. */}
      {(self || tiers.length > 0) && (
        <section className="mg-profile-card">
          <div className="mg-profile-card__head">
            <h2 className="mg-profile-card__title">{tpt('strength')}</h2>
            {self && (
              <Link href="/achievements?view=strength" className="mg-profile-card__link">
                {t('seeAllBadges')}
              </Link>
            )}
          </div>
          {tiers.length ? (
            <ul className="mg-program-list">
              {tiers.map((l) =>
                self ? (
                  <li key={l.exerciseId}>
                    <Link href={`/exercises/${encodeURIComponent(l.exerciseId)}`} className="mg-program-row">
                      <span className="mg-program-row__name">{names.get(l.exerciseId) ?? l.exerciseId}</span>
                      <StrengthTier tier={l.tier} />
                    </Link>
                  </li>
                ) : (
                  <li key={l.exerciseId} className="mg-program-row">
                    <span className="mg-program-row__name">{names.get(l.exerciseId) ?? l.exerciseId}</span>
                    <StrengthTier tier={l.tier} />
                  </li>
                ),
              )}
            </ul>
          ) : (
            <p className="mg-notes__empty">{tg('strength.empty')}</p>
          )}
          {self && (
            <>
              <ShareLevelsToggle initial={profile.shareLevels} />
            </>
          )}
        </section>
      )}
      {/* Vitórias no ranking semanal (pódio de cada semana); as minhas com "Partilhar". */}
      {wins.length > 0 && (
        <section className="mg-profile-card">
          <div className="mg-profile-card__head">
            <h2 className="mg-profile-card__title">{tr('wins')}</h2>
            {self && (
              <Link href="/achievements?view=ranking" className="mg-profile-card__link">
                {t('seeAllBadges')}
              </Link>
            )}
          </div>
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
        </section>
      )}
      {self && (
        <Link href="/achievements" className="mg-btn mg-btn--subtle mg-btn--block">
          {t('allAchievements')}
        </Link>
      )}
    </>
  );
  const postsPanel = posts.length ? (
    posts.map((p) => <PostCard key={p.id} post={p} locale={locale} />)
  ) : (
    <p className="mg-notes__empty">{self ? t('noPostsMine') : rel === 'none' || rel === 'outgoing' ? t('onlyPublic') : t('noPosts')}</p>
  );
  const about = coach?.about ? (
    <>
      <section className="mg-profile-card">
        <h2 className="mg-profile-card__title">{tpt('about')}</h2>
        <p className="mg-profile-card__text">{coach.about.bio || tcp('noBio')}</p>
      </section>
      {coach.about.gallery.length > 0 && (
        <section className="mg-profile-card">
          <h2 className="mg-profile-card__title">{tcp('photos')}</h2>
          <div className="mg-profile-gallery">
            {coach.about.gallery.map((src) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={src} src={src} alt="" loading="lazy" />
            ))}
          </div>
        </section>
      )}
      {/* Só para o aluno com vínculo ativo, discreto, no fim do Sobre. */}
      {coach.myLink && (
        <div className="mg-coach-profile__end">
          <p className="mg-coach-hint">{tcp('endHint')}</p>
          <EndLinkButton linkId={coach.myLink.id} side="student" name={profile.displayName} subtle afterHref="/corpo" />
        </div>
      )}
    </>
  ) : undefined;
  const team = coach?.team ? (
    <>
      <section className="mg-profile-card">
        <div className="mg-profile-card__head">
          <h2 className="mg-profile-card__title">{tcp('teamTitle', { name: firstName })}</h2>
          <span className="mg-profile-card__meta">{tcp('teamCount', { n: coach.team.length })}</span>
        </div>
        <p className="mg-profile-card__note">{viewerId === profile.userId ? tcp('teamOnlyMine') : tcp('teamOnly', { name: firstName })}</p>
        {coach.team.length ? (
          <ul className="mg-profile-team">
            {coach.team.map((m) => (
              <li key={m.userId} className="mg-profile-team__item">
                <Avatar name={m.name} url={m.avatarUrl} size={56} level={m.level} />
                <span className="mg-profile-team__name">{m.userId === viewerId ? tcp('you') : m.name.split(/\s+/)[0]}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mg-notes__empty">{tcp('teamEmpty')}</p>
        )}
      </section>
      {coach.myLink && <TeamToggle linkId={coach.myLink.id} initial={coach.myLink.showInTeam} />}
    </>
  ) : undefined;
  return (
    <>
      {self ? (
        <section className="mg-profile-head mg-profile-head--self">
          <FramedAvatar name={profile.displayName} url={profile.avatarUrl ?? null} level={game.summary.level} />
          <div className="mg-profile-head__text">
            <p className="mg-profile-head__name">{profile.displayName}</p>
            <p className="mg-profile-head__handle">
              @{profile.handle} ·{' '}
              <Link href="/friends" className="mg-profile-head__friends">
                {t('friendsCount', { n: friendsCount })}
              </Link>
            </p>
            {profile.bio && <p className="mg-profile-head__bio">{profile.bio}</p>}
          </div>
        </section>
      ) : (
        <>
          <section className="mg-profile-head">
            <Avatar name={profile.displayName} url={profile.avatarUrl ?? null} size={72} />
            <div className="mg-profile-head__text">
              {/* div (não p): o visto traz a folha explicativa, que não pode ficar dentro de um parágrafo. */}
              <div className="mg-profile-head__name">
                {profile.displayName}
                {coach && <VerifiedBadge />}
              </div>
              <p className="mg-profile-head__handle">
                @{profile.handle} · {t('friendsCount', { n: friendsCount })}
              </p>
            </div>
            {/* O selo mostra o nível; não é um botão (só reabriria esta página). */}
            <span className="mg-level__seal" role="img" aria-label={tg('level', { n: game.summary.level })}>
              <Image className="mg-level__frame" src={levelFrame(game.summary.level)} alt="" width={60} height={60} />
              {!levelArtHasNumber(game.summary.level) && <span className="mg-level__num">{game.summary.level}</span>}
            </span>
          </section>
          {profile.bio && <p className="mg-profile-head__bio mg-profile-head__bio--below">{profile.bio}</p>}
        </>
      )}
      {/* No Eu: nível, XP até ao próximo e semanas seguidas (toca para abrir as Conquistas). */}
      {self && (
        <Link href="/achievements" className="mg-profile-xp">
          <span className="mg-profile-xp__row">
            <span>{tg('level', { n: game.summary.level })}</span>
            <span>{tg('xpOf', { into: game.summary.into, span: game.summary.span })}</span>
          </span>
          <span className="mg-level__bar" role="progressbar" aria-valuemin={0} aria-valuemax={game.summary.span} aria-valuenow={game.summary.into} aria-label={tg('toNext')}>
            <span className="mg-level__fill" style={{ width: `${Math.round((game.summary.into / game.summary.span) * 100)}%` }} />
          </span>
          {game.summary.weeks.current > 0 && <span className="mg-level__meta">{tg('streak', { n: game.summary.weeks.current })}</span>}
        </Link>
      )}
      {self ? (
        <>
          <Link href="/feed/profile" className="mg-btn mg-btn--subtle mg-btn--block">
            {t('editProfile')}
          </Link>
          {coachSlot}
        </>
      ) : (
        <ProfileActions userId={profile.userId} rel={rel} friendshipId={friendshipId} messageHref={coach?.myLink ? `/chat/${coach.myLink.id}` : null} />
      )}
      {/* Os três destaques (emblemas mais difíceis e, se a pessoa mostrar a força, a melhor medalha). */}
      {highlights.length > 0 && (
        <ul className="mg-profile-highlights" aria-label={t('highlights')}>
          {highlights.map((h) =>
            h.kind === 'badge' ? (
              <li key={h.id} className="mg-profile-highlights__item">
                <Image src={badgeArt(h.id)} alt="" width={72} height={72} />
                <span className="mg-profile-highlights__name">{tg(`badges.${h.id}.name`)}</span>
                <span className="mg-profile-highlights__meta">{formatDayMonth(h.earnedOn as never, locale)}</span>
              </li>
            ) : (
              <li key={h.exerciseId} className="mg-profile-highlights__item">
                <Image src={tierArt(h.tier)} alt="" width={72} height={72} />
                <span className="mg-profile-highlights__name">{tg(`tiers.${h.tier}`)}</span>
                <span className="mg-profile-highlights__meta">{names.get(h.exerciseId) ?? h.exerciseId}</span>
              </li>
            ),
          )}
        </ul>
      )}
      {rel === 'blocked' ? null : (
        <ProfileTabs
          initial={initialTab}
          panels={
            self
              ? { ...(children ? { evolution: children } : {}), achievements, posts: postsPanel }
              : { ...(about ? { about } : {}), posts: postsPanel, ...(team ? { team } : {}), achievements }
          }
        />
      )}
    </>
  );
}
