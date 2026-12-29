'use client';

import type { ReactNode, Ref } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Heart, MapPin } from 'lucide-react';
import { CLUB_SETS, CLUB_XP, clubClimbStep, clubTab, clubXp, type ClubDemoAction, type ClubDemoState, type ClubTab } from '@/lib/home/club-demo';
import { CLIMB_CHEERS, CLIMB_TOTAL, climbBoard, climbMe } from '@/lib/home/league-climb';
import { badgeArt, tierArt } from '@/lib/gamification/art';
import { XP } from '@/lib/gamification/xp';
import { ATHLETE_TABS, MeScreen, SessionScreen, SessionsScreen, TodayScreen, WorkoutsScreen } from '@/components/coach/landing/AthleteScreens';
import { Back, Card, Compare, Lines, PhoneFrame, Row } from '@/components/coach/landing/DemoUi';
import { MapSketch } from './MapSketch';

const NOOP = () => undefined;

/** O telemóvel da demonstração da home (R80): os ecrãs da app desenhados a partir de um `ClubDemoState`, com pessoas inventadas. */
export function ClubDemoPhone({
  state,
  dispatch = NOOP,
  theme = 'dark',
  still = false,
  screenRef,
  children,
}: {
  state: ClubDemoState;
  dispatch?: (a: ClubDemoAction) => void;
  theme?: 'light' | 'dark';
  still?: boolean;
  screenRef?: Ref<HTMLDivElement>;
  children?: ReactNode;
}) {
  const t = useTranslations('landing.phone');
  const p = useTranslations('coach.studentLanding.phone');
  const go = (screen: ClubDemoState['screen']) => dispatch({ type: 'go', screen });
  const tab = clubTab(state.screen);
  const step = clubClimbStep(state.finished);
  const standing = t('standing', { rank: climbMe(step).rank, total: CLIMB_TOTAL, xp: clubXp(state.finished) });

  const screens: Record<ClubDemoState['screen'], () => ReactNode> = {
    today: () => (
      <TodayScreen finished={state.finished} onStart={() => go(state.finished ? 'done' : 'session')}>
        <Card>
          <Row art={tierArt('gold')} title={t('league')} sub={standing} chevron onClick={() => go('ranking')} />
        </Card>
      </TodayScreen>
    ),
    session: () => <SessionScreen sets={state.sets} total={CLUB_SETS} onBack={() => go('today')} onSet={() => dispatch({ type: 'set' })} onFinish={() => dispatch({ type: 'finish' })} />,
    done: () => (
      <>
        <Back label={p('back')} onClick={() => go('today')} />
        <p className="mg-demo__title">{p('doneTitle')}</p>
        <div className="mg-demo__card mg-demo__prize">
          <Image src={badgeArt('first_pr')} width={96} height={96} alt="" />
          <strong className="mg-num">{t('xpGain', { n: CLUB_XP })}</strong>
          <span>{p('record')}</span>
        </div>
        <Card title={p('vsLast')}>
          <Compare name={p('e1')} sets={p('e1r')} diff={p('e1d')} />
          <Compare name={p('e2')} sets={p('e2r')} diff="+1 rep" />
        </Card>
        <button type="button" className="mg-demo__pill mg-demo__pill--main mg-demo__pill--wide" data-tap="share" onClick={() => (state.shared ? go('feed') : dispatch({ type: 'share' }))}>
          {state.shared ? t('seePost') : t('share')}
        </button>
      </>
    ),
    feed: () => (
      <>
        <p className="mg-demo__title mg-demo__title--tab">{p('tabs.feed')}</p>
        <div className="mg-demo__card">
          <Row art={tierArt('gold')} title={t('league')} sub={standing} chevron tap="ranking" onClick={() => go('ranking')} />
        </div>
        {state.shared && (
          <div className="mg-demo__card mg-demo__post">
            <Row initials={t('you').slice(0, 1)} title={t('you')} sub={t('now')} />
            <PostData title={p('workout')} time={p('duration')} sets="18" records="1" />
            <p className="mg-demo__cheers">
              <Heart size={16} aria-hidden="true" />
              {t('cheers', { n: CLIMB_CHEERS - 1, xp: CLIMB_CHEERS * XP.cheer })}
            </p>
          </div>
        )}
        <Card title={t('meets')}>
          <Row lead={<MapPin size={18} strokeWidth={1.75} />} title={t('meetTitle')} sub={t('meetWhen', { n: state.going ? 4 : 3 })} chevron tap="meet" onClick={() => go('meet')} />
        </Card>
        {!state.shared && (
          <div className="mg-demo__card mg-demo__post">
            <Row initials="CM" title="Carolina Matos" sub={t('ago')} />
            <PostData title={p('w3')} time="52 min" sets="18" records="1" />
          </div>
        )}
      </>
    ),
    ranking: () => (
      <>
        <Back label={p('back')} tap="back" onClick={() => go('feed')} />
        <div className="mg-demo__league">
          <Image src={tierArt('gold')} width={64} height={64} alt="" />
          <span>
            <p className="mg-demo__title">{t('league')}</p>
            <small>{t('weekEnds')}</small>
          </span>
        </div>
        <LeagueRows step={step} />
        <p className="mg-demo__muted mg-demo__muted--after">{t('fair')}</p>
      </>
    ),
    meet: () => (
      <>
        <Back label={p('back')} tap="back" onClick={() => go('feed')} />
        <p className="mg-demo__title">{t('meetTitle')}</p>
        <MapSketch />
        <Card>
          <Row initials="TN" title={t('meetHost')} sub={t('meetWhere')} />
          <Row lead={<MapPin size={18} strokeWidth={1.75} />} title={t('meetDay')} sub={t('meetCount', { n: state.going ? 4 : 3, max: 5 })} />
        </Card>
        <button type="button" className="mg-demo__pill mg-demo__pill--main mg-demo__pill--wide" data-tap="join" disabled={state.going} onClick={() => dispatch({ type: 'join' })}>
          {state.going ? t('meetGoing') : t('meetJoin')}
        </button>
      </>
    ),
    workouts: () => <WorkoutsScreen onOpen={() => go('today')} />,
    sessions: () => <SessionsScreen finished={state.finished} />,
    me: () => <MeScreen />,
  };

  return (
    <PhoneFrame
      theme={theme}
      still={still}
      screen={state.screen}
      screenRef={screenRef}
      tabs={ATHLETE_TABS.map(({ id, icon }) => ({ id, icon, label: p(`tabs.${id}`), on: tab === id }))}
      onTab={(id) => go(id as ClubTab)}
      overlay={children}
    >
      {screens[state.screen]()}
    </PhoneFrame>
  );
}

/** Publicação de um treino, como o cartão azul-aço do Feed (`PostDataCard`). */
function PostData({ title, time, sets, records }: { title: string; time: string; sets: string; records: string }) {
  const t = useTranslations('landing.phone');
  return (
    <div className="mg-demo__post-data">
      <strong>{title}</strong>
      <span className="mg-num">
        <Lines title={time} sub={t('time')} />
        <Lines title={sets} sub={t('sets')} />
        <Lines title={records} sub={t('records')} />
      </span>
    </div>
  );
}

/**
 * A classificação de `climbBoard(step)`: cada pessoa é sempre o mesmo elemento e a linha desliza para o lugar novo
 * (`--row`). Também é o quadro da cena das ligas.
 */
export function LeagueRows({ step }: { step: number }) {
  const t = useTranslations('landing.phone');
  const board = climbBoard(step);
  return (
    <ol className="mg-league-board" role="list">
      {[...board]
        .sort((a, b) => a.userId.localeCompare(b.userId))
        .map((r) => {
          const me = r.userId === 'me';
          const name = me ? t('you') : r.name;
          return (
            <li key={r.userId} data-me={me || undefined} style={{ '--row': board.findIndex((x) => x.userId === r.userId) } as React.CSSProperties}>
              <b className="mg-num">{r.rank}</b>
              <span className="mg-demo__avatar" aria-hidden="true">
                {name
                  .split(' ')
                  .map((w) => w[0])
                  .join('')}
              </span>
              <span className="mg-league-board__name">{name}</span>
              <span key={r.xp} className="mg-league-board__xp mg-num">
                {r.xp} XP
              </span>
            </li>
          );
        })}
    </ol>
  );
}
