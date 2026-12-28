'use client';

import type { ReactNode, Ref } from 'react';
import { useTranslations } from 'next-intl';
import { CalendarDays, CircleUserRound, History, ListChecks, Trophy, Users } from 'lucide-react';
import { STUDENT_SETS, studentTab, type StudentDemoAction, type StudentDemoState, type StudentTab } from '@/lib/coach/student-demo';
import { Back, Bubble, Card, Compare, Composer, Lines, Metric, PhoneFrame, Row } from './DemoUi';

const TABS = [
  { id: 'feed', icon: Users },
  { id: 'workouts', icon: ListChecks },
  { id: 'today', icon: CalendarDays },
  { id: 'sessions', icon: History },
  { id: 'me', icon: CircleUserRound },
] as const;
const MUSCLES = [
  { key: 'mu1', sets: 12 },
  { key: 'mu2', sets: 10 },
  { key: 'mu3', sets: 8 },
] as const;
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
  const ready = state.sets === STUDENT_SETS;

  const screens: Record<StudentDemoState['screen'], () => ReactNode> = {
    today: () => (
      <>
        <div className="mg-demo__top">
          <span>{t('day')}</span>
        </div>
        <p className="mg-demo__headline">{state.finished ? t('headlineDone') : t('headline')}</p>
        <Card title={t('workout')} side={t('duration')}>
          <Row icon title={t('e1')} sub={t('e1s')} />
          <Row icon title={t('e2')} sub={t('e2s')} />
          <Row icon title={t('e3')} sub={t('e3s')} />
        </Card>
        <button type="button" className="mg-demo__pill mg-demo__pill--main mg-demo__pill--wide" data-tap="start" onClick={() => go(state.finished ? 'done' : 'session')}>
          {state.finished ? t('seeWorkout') : t('start')}
        </button>
        <Card>
          <Row initials={initials(coach)} title={t('byCoach', { name: coach })} sub={t('note')} />
        </Card>
      </>
    ),
    session: () => (
      <>
        <Back label={t('back')} onClick={() => go('today')} />
        <p className="mg-demo__title">{t('e1')}</p>
        <p className="mg-demo__muted">{ready ? t('setsDone') : t('setOf', { n: state.sets + 1, total: STUDENT_SETS })}</p>
        <div className="mg-demo__metrics">
          <Metric label={t('weight')} value={t('weightValue')} unit="kg" up={t('weightUp')} />
          <Metric label={t('reps')} value="8" up={t('repsUp')} />
        </div>
        <Card title={t('sets')} side={t('lastTime')}>
          {Array.from({ length: STUDENT_SETS }, (_, i) => (
            <Row key={i} title={t('setN', { n: i + 1 })} sub={t('setText')} done={i < state.sets ? t('done') : undefined} side={i < state.sets ? undefined : t('todo')} />
          ))}
        </Card>
        <button type="button" className="mg-demo__pill mg-demo__pill--main mg-demo__pill--wide" data-tap={ready ? 'finish' : 'set'} onClick={() => dispatch({ type: ready ? 'finish' : 'set' })}>
          {ready ? t('finish') : t('completeSet')}
        </button>
      </>
    ),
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
      <>
        <p className="mg-demo__title mg-demo__title--tab">{t('tabs.workouts')}</p>
        <Card title={t('program')}>
          <Row icon title={t('workout')} sub={t('wMeta')} chevron onClick={() => go('today')} />
          <Row icon title={t('w2')} sub={t('wMeta')} />
          <Row icon title={t('w3')} sub={t('wMeta')} />
        </Card>
        <p className="mg-demo__muted">{t('byCoach', { name: coach })}</p>
      </>
    ),
    sessions: () => (
      <>
        <p className="mg-demo__title mg-demo__title--tab">{t('tabs.sessions')}</p>
        <Card>
          {state.finished && <Row icon title={t('workout')} sub={t('today')} done={t('done')} />}
          <Row icon title={t('w3')} sub={t('s1')} done={t('done')} />
          <Row icon title={t('w2')} sub={t('s2')} done={t('done')} />
        </Card>
      </>
    ),
    feed: () => (
      <>
        <p className="mg-demo__title mg-demo__title--tab">{t('tabs.feed')}</p>
        <Card>
          <Row initials="CM" title="Carolina Matos" sub={t('f1')} />
          <Row initials="TN" title="Tiago Neves" sub={t('f2')} />
        </Card>
      </>
    ),
    me: () => (
      <>
        <p className="mg-demo__title mg-demo__title--tab">{t('tabs.me')}</p>
        <Card title={t('week')} side={t('weekN')}>
          <div className="mg-demo__week">
            {[20, 21, 22, 23, 24, 25, 26].map((d, i) => (
              <span key={d} data-day={{ 21: 'done', 22: 'now', 24: 'plan', 26: 'plan' }[d]}>
                <small aria-hidden="true">{t('days')[i]}</small>
                {d}
              </span>
            ))}
          </div>
        </Card>
        <Card>
          <div className="mg-demo__record">
            <Trophy size={22} strokeWidth={1.75} aria-hidden="true" />
            <Lines title={t('record')} sub={t('recordS')} />
          </div>
        </Card>
        <Card title={t('muscle')}>
          {MUSCLES.map((m, i) => (
            <div key={m.key} className="mg-demo__bar">
              <span>{t(m.key)}</span>
              <span>{t('nSets', { n: m.sets })}</span>
              <i aria-hidden="true">
                <b style={{ width: `${(m.sets / 12) * 100}%`, animationDelay: `${i * 90}ms` }} />
              </i>
            </div>
          ))}
        </Card>
      </>
    ),
  };

  return (
    <PhoneFrame
      theme={theme}
      still={still}
      screen={state.screen}
      screenRef={screenRef}
      tabs={TABS.map(({ id, icon }) => ({ id, icon, label: t(`tabs.${id}`), on: tab === id }))}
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
