'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Check } from 'lucide-react';
import { CLIMB, CLIMB_CHEERS, CLIMB_SETS, CLIMB_TOTAL, climbMe } from '@/lib/home/league-climb';
import { LEAGUES } from '@/lib/social/leagues';
import { tierArt } from '@/lib/gamification/art';
import { useSceneStep } from '@/components/coach/landing/useSceneStep';
import { LeagueRows } from './ClubDemoPhone';

/**
 * «O teu lugar no clube» (R80): uma semana na liga, presa ao scroll. Cada momento dá o XP verdadeiro das regras e a
 * linha «Tu» sobe um lugar, do 5.º ao 1.º. Com movimento reduzido, mostra a semana já no fim.
 */
export function LeagueClimbScene() {
  const t = useTranslations('landing.climb');
  const tr = useTranslations('ranking');
  const { ref, active } = useSceneStep(CLIMB.length, true);
  const me = climbMe(active);
  return (
    <section className="mg-climb" id="leagues" ref={ref} data-scene="climb" data-top={active === CLIMB.length - 1 || undefined}>
      <div className="mg-climb__pin">
        <div className="mg-climb__copy">
          <h2 className="mg-clp__h2">{t('title')}</h2>
          <p className="mg-clp__lead">{t('lead')}</p>
          <ol className="mg-climb__moments" role="list">
            {CLIMB.slice(1).map((c, i) => (
              <li key={c.id} data-state={active === i + 1 ? 'now' : active > i + 1 ? 'done' : undefined}>
                <span aria-hidden="true">
                  <Check size={16} />
                </span>
                {t(`m.${c.id}`, { sets: CLIMB_SETS, n: CLIMB_CHEERS })}
                <b className="mg-num">+{c.xp} XP</b>
              </li>
            ))}
          </ol>
        </div>
        <div className="mg-climb__board">
          <div className="mg-climb__medals" aria-hidden="true">
            {LEAGUES.map((l) => (
              <span key={l} data-on={l === 'gold' || undefined}>
                <Image src={tierArt(l)} width={128} height={128} alt="" />
                <small>{tr(`leagues.${l}`)}</small>
              </span>
            ))}
          </div>
          <p className="mg-climb__standing" key={active}>
            {t('standing', { rank: me.rank, total: CLIMB_TOTAL })}
          </p>
          <LeagueRows step={active} />
        </div>
      </div>
    </section>
  );
}
