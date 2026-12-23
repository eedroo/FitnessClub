import Image from 'next/image';
import Link from '@/components/ui/Link';
import { getTranslations } from 'next-intl/server';
import { ChevronRight } from 'lucide-react';
import type { LeagueBoard } from '@/lib/social/ranking';
import { aroundMe } from '@/lib/social/leagues';
import { tierArt } from '@/lib/gamification/art';
import { Avatar } from './Avatar';

/**
 * O ranking da semana (R46), em dois tamanhos. Compacto: uma linha antes das publicações (Todos e Amigos). Aberto: o
 * primeiro bloco da Comunidade, com as três posições à volta de quem vê e «Ver ranking completo». As regras não mudam.
 */
export async function LeagueCard({ board, open = false }: { board: LeagueBoard; open?: boolean }) {
  const tr = await getTranslations('ranking');
  const tc = await getTranslations('social.community');
  const me = board.rows.find((r) => r.me);
  const league = tr('league', { name: tr(`leagues.${board.myLeague}`) });
  if (!open) {
    return (
      <Link href="/ranking" className="mg-league-card mg-league-card--compact">
        <Image src={tierArt(board.myLeague)} alt="" width={44} height={44} />
        <span className="mg-league-card__text">
          <span className="mg-league-card__title">{league}</span>
          <span className="mg-league-card__meta">{me ? tr('feedRank', { rank: me.rank, total: board.rows.length, xp: me.xp }) : tr('feedJoin')}</span>
        </span>
        <ChevronRight size={20} aria-hidden="true" />
      </Link>
    );
  }
  const near = aroundMe(board.rows);
  return (
    <section className="mg-league-card" aria-label={league}>
      <div className="mg-league-card__head">
        <Image src={tierArt(board.myLeague)} alt="" width={56} height={56} />
        <span className="mg-league-card__text">
          <span className="mg-league-card__title mg-league-card__title--big">{league}</span>
          <span className="mg-league-card__meta">{me ? tc('weekEnds') : tr('feedJoin')}</span>
        </span>
      </div>
      {near.length > 0 && (
        <ol className="mg-league-card__list">
          {near.map((r) => (
            <li key={r.userId} className={r.me ? 'mg-league-card__row mg-league-card__row--me' : 'mg-league-card__row'}>
              <span className="mg-league-card__pos">{r.rank}</span>
              <Avatar name={r.name} url={r.avatarUrl} size={32} />
              <span className="mg-league-card__name">{r.me ? tc('you') : r.name}</span>
              <span className="mg-league-card__xp">{r.xp} XP</span>
            </li>
          ))}
        </ol>
      )}
      <Link href="/ranking" className="mg-btn mg-btn--subtle mg-btn--block">
        {tc('seeRanking')}
      </Link>
    </section>
  );
}
