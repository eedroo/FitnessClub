'use client';

import type { ReactNode, Ref } from 'react';
import { useTranslations } from 'next-intl';
import { STUDENT_SETS, studentTab, type StudentDemoAction, type StudentDemoState, type StudentTab } from '@/lib/coach/student-demo';
import { ATHLETE_TABS, MeScreen, SessionScreen, SessionsScreen, TodayScreen, WorkoutsScreen } from './AthleteScreens';
import { Back, Bubble, Card, Compare, Composer, PhoneFrame, Row } from './DemoUi';

const NOOP = () => undefined;

/** O telemóvel da demonstração do aluno (R67): os ecrãs do app desenhados a partir de um `StudentDemoState`, com o nome do coach. */
export function StudentDemoPhone({
  coach,
  state,
  dispatch = NOOP,
  theme = 'dark',
  still = false,
  screenRef,
  children,
}: {
  coach: string;
  state: StudentDemoState;
  dispatch?: (a: StudentDemoAction) => void;
  theme?: 'light' | 'dark';
  still?: boolean;
  screenRef?: Ref<HTMLDivElement>;
  children?: ReactNode;
}) {
  const t = useTranslations('coach.studentLanding.phone');
  const go = (screen: StudentDemoState['screen']) => dispatch({ type: 'go', screen });
  const tab = studentTab(state.screen);
  const question = state.question ?? t('questionText');

  const screens: Record<StudentDemoState['screen'], () => ReactNode> = {
    today: () => (
      <TodayScreen finished={state.finished} onStart={() => go(state.finished ? 'done' : 'session')}>
        <Card>
          <Row initials={initials(coach)} title={t('byCoach', { name: coach })} sub={t('note')} />
        </Card>
      </TodayScreen>
    ),
    session: () => <SessionScreen sets={state.sets} total={STUDENT_SETS} onBack={() => go('today')} onSet={() => dispatch({ type: 'set' })} onFinish={() => dispatch({ type: 'finish' })} />,
    done: () => (
      <>
        <Back label={t('back')} onClick={() => go('today')} />
        <p className="mg-demo__title">{t('doneTitle')}</p>
        <Card title={t('vsLast')}>
          <Compare name={t('e1')} sets={t('e1r')} diff={t('e1d')} />
          <Compare name={t('e2')} sets={t('e2r')} diff="+1 rep" />
        </Card>
        <div className="mg-demo__bubble mg-demo__bubble--late">
          <small>{coach}</small>
          <p>{t('comment')}</p>
        </div>
        <button type="button" className="mg-demo__pill mg-demo__pill--wide" data-tap="open-question" onClick={() => go('question')}>
          {t('ask')}
        </button>
      </>
    ),
    question: () => (
      <>
        <Back label={t('back')} onClick={() => go(state.finished ? 'done' : 'today')} />
        <p className="mg-demo__title">{t('ask')}</p>
        <p className="mg-demo__muted">{t('e1')}</p>
        {state.asked ? (
          <>
            <Bubble text={question} meta={t('sentNow')} />
            <div className="mg-demo__bubble mg-demo__bubble--late">
              <small>{coach}</small>
              <p>{t('answer')}</p>
            </div>
          </>
        ) : (
          <Composer label={t('ask')} value={question} tap="send-question" send={t('send')} onChange={(text) => dispatch({ type: 'write', text })} onSend={() => dispatch({ type: 'ask' })} />
        )}
      </>
    ),
    workouts: () => (
      <WorkoutsScreen onOpen={() => go('today')}>
        <p className="mg-demo__muted">{t('byCoach', { name: coach })}</p>
      </WorkoutsScreen>
    ),
    sessions: () => <SessionsScreen finished={state.finished} />,
    feed: () => (
      <>
        <p className="mg-demo__title mg-demo__title--tab">{t('tabs.feed')}</p>
        <Card>
          <Row initials="CM" title="Carolina Matos" sub={t('f1')} />
          <Row initials="TN" title="Tiago Neves" sub={t('f2')} />
        </Card>
      </>
    ),
    me: () => <MeScreen />,
  };

  return (
    <PhoneFrame
      theme={theme}
      still={still}
      screen={state.screen}
      screenRef={screenRef}
      tabs={ATHLETE_TABS.map(({ id, icon }) => ({ id, icon, label: t(`tabs.${id}`), on: tab === id }))}
      onTab={(id) => go(id as StudentTab)}
      overlay={children}
    >
      {screens[state.screen]()}
    </PhoneFrame>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
