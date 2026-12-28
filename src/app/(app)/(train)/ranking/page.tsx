import type { Metadata } from 'next';
import Image from 'next/image';
import Link from '@/components/ui/Link';
import { getTranslations } from 'next-intl/server';
import { ChevronDown } from 'lucide-react';
import { bodyPage } from '@/lib/fitness/page';
import { getLeagueBoard, type BoardRow } from '@/lib/social/ranking';
import { LEAGUES, LEAGUE_FROM, isLeague } from '@/lib/social/leagues';
import { myStanding, podiumSplit, repeatedNames } from '@/lib/social/ranking-view';
import { tierArt } from '@/lib/gamification/art';
import { addDays, formatDayMonth } from '@/lib/dates';
import { BodyHeader } from '@/components/body/BodyHeader';
import { Avatar } from '@/components/social/Avatar';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('ranking');
  return { title: t('title') };
}

/**
 * R69 — Ranking semanal por ligas. As regras não mudam (`leagues.ts`): a liga de cada um pelo nível, posição pelo XP
 * de domingo a sábado, vitória para os três primeiros. A minha liga abre primeiro; `?league=` mostra outra.
 */
export default async function RankingPage({ searchParams }: { searchParams: { league?: string } }) {
  const { userId, locale } = await bodyPage();
  const [t, tg, tf] = await Promise.all([getTranslations('ranking'), getTranslations('game'), getTranslations('fitness')]);
  const board = await getLeagueBoard(userId, isLeague(searchParams.league) ? searchParams.league : undefined);
  const name = (l: (typeof LEAGUES)[number]) => t(`leagues.${l}`);
  const mine = board.league === board.myLeague;
  const standing = mine ? myStanding(board.rows) : null;
  const { podium, rest } = podiumSplit(board.rows);
  const twins = repeatedNames(board.rows);
  const who = (r: BoardRow) => (r.me ? t('youShort') : r.name);
  // O @ fica sempre para leitores de ecrã; à vista só quando dois nomes são iguais.
  const label = (r: BoardRow) => t('rowLabel', { rank: r.rank, name: r.me ? t('you', { name: r.name }) : r.name, handle: r.handle, xp: r.xp });
  const href = (r: BoardRow) => `/u/${r.handle}`;
  const place = [podium[1], podium[0], podium[2]];
  return (
    <>
      <BodyHeader title={t('title')} backHref="/feed" backLabel={tf('nav.feed')} />
      <div className="mg-body-shell__main mg-rank">
        <p className="mg-rank__week">{t('week', { from: formatDayMonth(board.weekStart, locale), to: formatDayMonth(addDays(board.weekStart, 6), locale) })}</p>

        <nav className="mg-rank__leagues" aria-label={t('leaguesLabel')}>
          {LEAGUES.map((l) => (
            <Link
              key={l}
              href={l === board.myLeague ? '/ranking' : `/ranking?league=${l}`}
              replace
              className={l === board.league ? 'mg-rank__league mg-rank__league--on' : 'mg-rank__league'}
              aria-current={l === board.league ? 'page' : undefined}
              aria-label={l === board.myLeague ? t('leagueMine', { name: name(l) }) : name(l)}
            >
              <Image src={tierArt(l)} alt="" width={36} height={36} />
              <span>{name(l)}</span>
            </Link>
          ))}
        </nav>

        <section className="mg-todo-group mg-rank__card" aria-labelledby="rank-league">
          <div className="mg-rank__card-head">
            <h2 id="rank-league" className="mg-rank__card-title">
              {t('league', { name: name(board.league) })}
            </h2>
            {mine && <span className="mg-rank__mine">{t('mineTag')}</span>}
          </div>
          {standing && (
            <p className="mg-rank__me">
              {standing.kind === 'first' ? t('meFirst', { rank: standing.rank, total: standing.total }) : t('meBehind', { rank: standing.rank, total: standing.total, gap: standing.gap, above: standing.aboveRank })}
            </p>
          )}
          {podium.length === 3 && (
            <ol className="mg-rank__podium" aria-label={t('podium')}>
              {place.map((r, i) =>
                r ? (
                  <li key={r.userId} className={`mg-rank__step mg-rank__step--${i === 1 ? 'first' : 'side'}${r.me ? ' mg-rank__step--me' : ''}`}>
                    <Link href={href(r)} className="mg-rank__step-link" aria-label={label(r)}>
                      <span className="mg-rank__step-avatar">
                        <Avatar name={r.name} url={r.avatarUrl} size={i === 1 ? 64 : 48} />
                        <span className="mg-rank__step-badge" aria-hidden="true">
                          {r.rank}
                        </span>
                      </span>
                      <span className="mg-rank__step-name" aria-hidden="true">
                        {who(r)}
                      </span>
                      {twins.has(r.name) && (
                        <span className="mg-rank__step-handle" aria-hidden="true">
                          @{r.handle}
                        </span>
                      )}
                      <span className="mg-rank__step-xp" aria-hidden="true">
                        {t('xp', { n: r.xp })}
                      </span>
                    </Link>
                  </li>
                ) : null,
              )}
            </ol>
          )}
        </section>

        {!board.inRanking && (
          <p className="mg-rank__out">
            <Link href="/feed/profile">{t('out')}</Link>
          </p>
        )}

        {board.rows.length ? (
          rest.length > 0 && (
            <ol className="mg-todo-group mg-rank__list" aria-label={t('listLabel')}>
              {rest.map((r) => (
                <li key={r.userId}>
                  <Link href={href(r)} className={r.me ? 'mg-rank__row mg-rank__row--me' : 'mg-rank__row'} aria-label={label(r)}>
                    <span className="mg-rank__pos" aria-hidden="true">
                      {r.rank}
                    </span>
                    <Avatar name={r.name} url={r.avatarUrl} size={36} />
                    <span className="mg-rank__text" aria-hidden="true">
                      <span className="mg-rank__name">{who(r)}</span>
                      <span className="mg-rank__meta">
                        {twins.has(r.name) ? `@${r.handle} · ` : ''}
                        {tg('level', { n: r.level })}
                      </span>
                    </span>
                    <span className="mg-rank__xp" aria-hidden="true">
                      {t('xp', { n: r.xp })}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )
        ) : (
          <p className="mg-body-empty">{t('empty')}</p>
        )}

        <details className="mg-guide mg-guide--collapsible mg-rank__how">
          <summary className="mg-guide__summary">
            <span>{t('how.title')}</span>
            <ChevronDown size={18} className="mg-guide__chevron" aria-hidden="true" style={{ marginLeft: 'auto' }} />
          </summary>
          <p className="mg-day-metrics__note">{t('how.text')}</p>
          <ul className="mg-league-how__list">
            {LEAGUES.map((l, i) => {
              const next = LEAGUES[i + 1];
              return <li key={l}>{next ? t('how.range', { name: name(l), from: LEAGUE_FROM[l], to: LEAGUE_FROM[next] - 1 }) : t('how.rangeTop', { name: name(l), from: LEAGUE_FROM[l] })}</li>;
            })}
          </ul>
        </details>
      </div>
    </>
  );
}
