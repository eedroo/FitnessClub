import type { ReactNode } from 'react';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Check, Heart, MessageCircle, UserPlus } from 'lucide-react';
import { badgeArt } from '@/lib/gamification/art';
import { MapSketch } from './MapSketch';

const GROUP = [
  { initials: 'CM', name: 'Carolina Matos', n: 3 },
  { initials: 'TN', name: 'Tiago Neves', n: 3 },
  { initials: 'IS', name: 'Inês Santos', n: 2 },
];

/**
 * «Encontra as tuas pessoas» (R80): cartões grandes numa faixa que anda para o lado com o scroll. Sem JavaScript ou com
 * movimento reduzido, são uma grelha normal. `coach`: o módulo de coach está ligado para alguém.
 */
export async function CommunityScene({ coach }: { coach: boolean }) {
  const [t, p] = await Promise.all([getTranslations('landing.community'), getTranslations('coach.studentLanding.phone')]);
  const card = (id: 'feed' | 'groups' | 'meet' | 'cheers' | 'friends' | 'coach', art: ReactNode) => (
    <li className={`mg-people__card mg-people__card--${id}`}>
      <div className="mg-people__art" aria-hidden="true">
        {art}
      </div>
      <h3>{t(`${id}.t`)}</h3>
      <p>{t(`${id}.x`)}</p>
    </li>
  );
  return (
    <section className="mg-people" id="community" data-scene="people">
      <div className="mg-people__pin">
        <header className="mg-people__head">
          <h2 className="mg-clp__h2">{t('title')}</h2>
          <p className="mg-clp__lead">{t('lead')}</p>
        </header>
        <ul className="mg-people__track" role="list">
          {card(
            'feed',
            <div className="mg-people__ui">
              <Who initials="CM" name="Carolina Matos" sub={t('feed.ago')} />
              <div className="mg-demo__post-data">
                <strong>{p('w3')}</strong>
                <span className="mg-num">
                  <span>{t('feed.stats')}</span>
                </span>
              </div>
              <span className="mg-people__acts mg-num">
                <Heart size={20} data-on /> 12 <MessageCircle size={20} /> 3
              </span>
            </div>,
          )}
          {card(
            'groups',
            <div className="mg-people__ui">
              <strong className="mg-people__title">{t('groups.name')}</strong>
              <small>{t('groups.goal')}</small>
              {GROUP.map((g) => (
                <div key={g.initials} className="mg-people__goal">
                  <span className="mg-demo__avatar">{g.initials}</span>
                  <span>
                    {g.name}
                    <i>
                      <b style={{ width: `${(g.n / 3) * 100}%` }} />
                    </i>
                  </span>
                  {g.n === 3 ? <Check size={18} /> : <small className="mg-num">{g.n}/3</small>}
                </div>
              ))}
            </div>,
          )}
          {card(
            'meet',
            <>
              <MapSketch />
              <div className="mg-people__ui mg-people__ui--over">
                <strong className="mg-people__title">{t('meet.name')}</strong>
                <small>{t('meet.when')}</small>
              </div>
            </>,
          )}
          {card(
            'cheers',
            <>
              <Image src={badgeArt('streak_4')} width={176} height={176} alt="" />
              <div className="mg-people__ui mg-people__ui--over">
                <Who initials="TN" name={t('cheers.from')} sub={t('cheers.said')} />
              </div>
            </>,
          )}
          {card(
            'friends',
            <div className="mg-people__ui">
              {GROUP.map((g, i) => (
                <div key={g.initials} className="mg-people__friend">
                  <Who initials={g.initials} name={g.name} sub={t(`friends.p${i + 1}`)} />
                  {i === 2 && (
                    <span className="mg-demo__pill mg-demo__pill--main">
                      <UserPlus size={16} />
                    </span>
                  )}
                </div>
              ))}
            </div>,
          )}
          {coach &&
            card(
              'coach',
              <div className="mg-people__ui">
                <Who initials="AF" name="André Faria" sub={t('coach.role')} />
                <p className="mg-demo__bubble">{t('coach.said')}</p>
              </div>,
            )}
        </ul>
      </div>
    </section>
  );
}

function Who({ initials, name, sub }: { initials: string; name: string; sub: string }) {
  return (
    <span className="mg-people__who">
      <span className="mg-demo__avatar">{initials}</span>
      <span className="mg-demo__lines">
        <strong>{name}</strong>
        <small>{sub}</small>
      </span>
    </span>
  );
}
