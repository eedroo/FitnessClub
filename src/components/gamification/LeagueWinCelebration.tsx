'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from '@/components/ui/Link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { markLeagueWinSeen } from '@/actions/social';
import { tierArt } from '@/lib/gamification/art';
import type { StrengthTier } from '@/lib/gamification/strength';
import { Button } from '@/components/ui/Button';

const CONFETTI = 28;

/**
 * Pop-up de vitória no ranking semanal (pódio da liga): a medalha da liga, a posição e confetes. Aparece uma vez;
 * fechar ou partilhar marca-a como vista. Nunca a meio de um treino nem na retrospectiva. Usa o mesmo visual do emblema novo.
 */
export function LeagueWinCelebration({ win }: { win: { league: string; rank: number; xp: number; weekStart: string } }) {
  const t = useTranslations('ranking.winPopup');
  const tr = useTranslations('ranking');
  const pathname = usePathname();
  const ref = useRef<HTMLDialogElement>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    // Nem a meio de um treino nem por cima da retrospectiva (ao domingo abre primeiro): aparece a seguir.
    if (pathname === '/session' || pathname.startsWith('/insights') || done) return;
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, [pathname, done]);

  const finish = () => {
    setDone(true);
    ref.current?.close();
    void markLeagueWinSeen().catch(() => undefined);
  };

  return (
    <dialog ref={ref} className="mg-celebrate" onCancel={finish} aria-labelledby="league-win-title">
      <div className="mg-celebrate__confetti" aria-hidden="true">
        {Array.from({ length: CONFETTI }, (_, k) => (
          <span key={k} className={`mg-celebrate__bit mg-celebrate__bit--${k % 4}`} style={{ left: `${(k * 37) % 100}%`, animationDelay: `${(k % 7) * 0.08}s` }} />
        ))}
      </div>
      <p className="mg-celebrate__kicker">{t('kicker')}</p>
      <Image className="mg-celebrate__art" src={tierArt(win.league as StrengthTier)} alt="" width={180} height={180} />
      <h2 id="league-win-title" className="mg-celebrate__title">
        {t('title', { rank: win.rank })}
      </h2>
      <p className="mg-celebrate__text">{t('text', { rank: win.rank, league: tr(`leagues.${win.league}`), xp: win.xp })}</p>
      <p className="mg-celebrate__text">{t('saved')}</p>
      <div className="mg-celebrate__actions">
        <Link href={`/feed/new?share=league:${win.weekStart}`} className="mg-btn mg-btn--primary" onClick={finish}>
          {t('share')}
        </Link>
        <Button variant="ghost" onClick={finish}>
          {t('close')}
        </Button>
      </div>
    </dialog>
  );
}
