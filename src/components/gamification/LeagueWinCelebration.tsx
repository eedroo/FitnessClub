'use client';

import { useState } from 'react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { markLeagueWinSeen } from '@/actions/social';
import { tierArt } from '@/lib/gamification/art';
import type { StrengthTier } from '@/lib/gamification/strength';
import { CelebrationScreen } from './CelebrationScreen';

/**
 * Vitória no ranking semanal (pódio da liga), no mesmo ecrã inteiro do emblema novo (R79): a medalha da liga, a
 * posição e «Partilhar». Aparece uma vez; fechar ou partilhar marca-a como vista. Nunca a meio de um treino nem na
 * retrospectiva.
 */
export function LeagueWinCelebration({ win }: { win: { league: string; rank: number; xp: number; weekStart: string } }) {
  const t = useTranslations('ranking.winPopup');
  const tr = useTranslations('ranking');
  const pathname = usePathname();
  const [done, setDone] = useState(false);
  const finish = () => {
    setDone(true);
    void markLeagueWinSeen().catch(() => undefined);
  };
  return (
    <CelebrationScreen
      open={pathname !== '/session' && !pathname.startsWith('/insights') && !done}
      labelId="league-win-title"
      kicker={t('kicker')}
      art={<Image src={tierArt(win.league as StrengthTier)} alt="" width={220} height={220} />}
      title={t('title', { rank: win.rank })}
      texts={[t('text', { rank: win.rank, league: tr(`leagues.${win.league}`), xp: win.xp }), t('saved')]}
      share={{ href: `/feed/new?share=league:${win.weekStart}`, label: t('share'), onClick: finish }}
      secondary={t('close')}
      onSecondary={finish}
      onCancel={finish}
    />
  );
}
