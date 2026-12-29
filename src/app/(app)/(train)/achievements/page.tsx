import type { Metadata } from 'next';
import Image from 'next/image';
import Link from '@/components/ui/Link';
import { ChevronDown, Share2 } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { exerciseName, type ExerciseNames } from '@/lib/fitness/library';
import { formatDayMonth, fromDbDate } from '@/lib/dates';
import { intlLocale } from '@/i18n/locales';
import { tierArt } from '@/lib/gamification/art';
import { BADGES, badgeNumbers, badgeSections, type BadgeState } from '@/lib/gamification/badges';
import type { StrengthTier as StrengthTierId } from '@/lib/gamification/strength';
import { getGamification, getStrengthLevels } from '@/lib/gamification/server';
import { BodyHeader } from '@/components/body/BodyHeader';
import { LevelHero } from '@/components/gamification/LevelHero';
import { AchievementsTabs, type AchievementsView } from '@/components/gamification/AchievementsTabs';
import { BadgeSections, type BadgeItem } from '@/components/gamification/BadgeSections';
import { StrengthRow } from '@/components/gamification/StrengthProgress';
import { ShareLevelsToggle } from '@/components/social/ShareLevelsToggle';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('game');
  return { title: t('title') };
}

const VIEWS: AchievementsView[] = ['badges', 'strength', 'ranking'];

/**
 * R79 — Conquistas: o nível em grande (partilhar no topo), «De onde vem o XP» fechado com o total à vista e três
 * partes (`?view=`): Emblemas (ganhos e a seguir, com a folha de cada um), Força (cada exercício com a linha R73,
 * só a pessoa vê, com o botão para a mostrar no perfil) e Ranking (as vitórias por semana). Só se lê o que a parte
 * aberta precisa.
 */
export default async function AchievementsPage({ searchParams }: { searchParams: { view?: string } }) {
  const { userId, locale } = await bodyPage();
  const view: AchievementsView = VIEWS.includes(searchParams.view as AchievementsView) ? (searchParams.view as AchievementsView) : 'badges';
  const [t, tf, ts, tr, game] = await Promise.all([
    getTranslations('game'),
    getTranslations('fitness'),
    getTranslations('social.share'),
    getTranslations('ranking'),
    getGamification(userId),
  ]);
  const { summary } = game;
  const nf = new Intl.NumberFormat(intlLocale(locale));
  const parts = [
    { key: 'sessions', n: summary.sessions, xp: summary.breakdown.sessions },
    { key: 'sets', n: summary.sets, xp: summary.breakdown.sets },
    { key: 'prs', n: summary.prs, xp: summary.breakdown.prs },
    { key: 'activities', n: summary.activities, xp: summary.breakdown.activities },
    { key: 'weeks', n: summary.weeks.weeks.length, xp: summary.breakdown.weeks },
    ...(summary.cheers ? [{ key: 'cheers', n: summary.cheers, xp: summary.breakdown.cheers } as const] : []),
  ] as const;

  return (
    <>
      <BodyHeader
        title={t('title')}
        backHref="/programs"
        backLabel={tf('nav.workouts')}
        actions={
          <Link href="/feed/new?share=level" className="mg-body-header__icon" aria-label={ts('level', { n: summary.level })}>
            <Share2 size={22} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        }
      />
      <div className="mg-body-shell__main mg-ach">
        <LevelHero summary={summary} />

        <details className="mg-ach-xp">
          <summary className="mg-ach-xp__summary">
            <span className="mg-ach-xp__title">{t('ach.xpFrom')}</span>
            <span className="mg-ach-xp__total">{t('ach.xpTotal', { n: nf.format(summary.xp) })}</span>
            <ChevronDown size={18} className="mg-ach-xp__chevron" aria-hidden="true" />
          </summary>
          <ul className="mg-ach-xp__list">
            {parts.map((p) => (
              <li key={p.key} className="mg-ach-xp__row">
                <span>{t(`from.${p.key}`, { n: p.n })}</span>
                <span className="mg-ach-xp__xp">{t('xp', { n: nf.format(p.xp) })}</span>
              </li>
            ))}
          </ul>
          <p className="mg-ach-xp__fair">{t('fair')}</p>
        </details>

        <AchievementsTabs view={view} />

        {view === 'badges' && <BadgesPart badges={game.badges} locale={locale} />}
        {view === 'strength' && <StrengthPart userId={userId} locale={locale} />}
        {view === 'ranking' && (
          <RankingPart userId={userId} locale={locale} labels={{ title: tr('wins'), none: tr('noWins'), share: ts('short') }} winTitle={(rank, league) => tr('winTitle', { rank, name: tr(`leagues.${league}`) })} winMeta={(date, xp) => tr('winMeta', { date, xp })} />
        )}
      </div>
    </>
  );
}

function BadgesPart({ badges, locale }: { badges: BadgeState[]; locale: Parameters<typeof formatDayMonth>[1] }) {
  const { earned, next } = badgeSections(badges);
  const item = (b: BadgeState): BadgeItem => ({ id: b.id, earned: b.earnedOn ? formatDayMonth(b.earnedOn, locale) : null, ...badgeNumbers(b) });
  return <BadgeSections earned={earned.map(item)} next={next.map(item)} total={BADGES.length} />;
}

async function StrengthPart({ userId, locale }: { userId: string; locale: Parameters<typeof exerciseName>[1] }) {
  const [t, ts, strength, profile] = await Promise.all([
    getTranslations('game'),
    getTranslations('social.share'),
    getStrengthLevels(userId),
    db.socialProfile.findUnique({ where: { userId }, select: { shareLevels: true } }),
  ]);
  const exercises = strength.levels.length ? await db.exercise.findMany({ where: { id: { in: strength.levels.map((l) => l.exerciseId) } }, select: { id: true, names: true } }) : [];
  const names = new Map(exercises.map((e) => [e.id, exerciseName(e.names as ExerciseNames, locale)]));
  // A ordem de sempre: medalha mais alta primeiro, depois o mais perto da seguinte.
  const order = ['diamond', 'platinum', 'gold', 'silver', 'bronze'];
  const levels = [...strength.levels].sort((a, b) => (a.tier ? order.indexOf(a.tier) : 9) - (b.tier ? order.indexOf(b.tier) : 9) || b.progress - a.progress);
  return (
    <section className="mg-ach-card" aria-labelledby="mg-ach-strength">
      <h2 id="mg-ach-strength" className="mg-ach-card__title">
        {t('ach.strengthTitle')}
      </h2>
      <p className="mg-ach-card__note">{t('strength.private')}</p>
      {strength.needsWeight && (
        <p className="mg-ach-card__note">
          <Link href="/weight">{t('strength.needsWeight')}</Link>
        </p>
      )}
      {levels.length ? (
        <ul className="mg-ach-strength">
          {levels.map((l) => {
            const name = names.get(l.exerciseId) ?? l.exerciseId;
            return (
              <li key={l.exerciseId} className="mg-ach-strength__item">
                <StrengthRow level={l} e1rmGrams={strength.best[l.exerciseId]?.e1rmGrams ?? null} bodyGrams={strength.bodyGrams} load={null} href={`/exercises/${encodeURIComponent(l.exerciseId)}`} title={name} />
                {l.tier && (
                  <Link href={`/feed/new?share=tier:${encodeURIComponent(l.exerciseId)}`} className="mg-ach-share" aria-label={`${ts('short')}: ${name}`}>
                    <Share2 size={20} aria-hidden="true" />
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mg-notes__empty">{t('strength.empty')}</p>
      )}
      <ShareLevelsToggle initial={profile?.shareLevels ?? false} />
    </section>
  );
}

async function RankingPart({
  userId,
  locale,
  labels,
  winTitle,
  winMeta,
}: {
  userId: string;
  locale: Parameters<typeof formatDayMonth>[1];
  labels: { title: string; none: string; share: string };
  winTitle: (rank: number, league: string) => string;
  winMeta: (date: string, xp: number) => string;
}) {
  const wins = await db.leagueResult.findMany({ where: { userId }, orderBy: { weekStart: 'desc' } });
  return (
    <section className="mg-ach-card" aria-labelledby="mg-ach-wins">
      <h2 id="mg-ach-wins" className="mg-ach-card__title">
        {labels.title}
      </h2>
      {wins.length ? (
        <ul className="mg-ach-wins">
          {wins.map((w) => {
            const week = fromDbDate(w.weekStart);
            return (
              <li key={w.id} className="mg-ach-wins__row">
                <Image src={tierArt(w.league as StrengthTierId)} alt="" width={44} height={44} />
                <span className="mg-ach-wins__text">
                  <span className="mg-ach-wins__name">{winTitle(w.rank, w.league)}</span>
                  <span className="mg-ach-wins__meta">{winMeta(formatDayMonth(week, locale), w.xp)}</span>
                </span>
                <Link href={`/feed/new?share=league:${week}`} className="mg-ach-share" aria-label={labels.share}>
                  <Share2 size={20} aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mg-notes__empty">{labels.none}</p>
      )}
    </section>
  );
}
