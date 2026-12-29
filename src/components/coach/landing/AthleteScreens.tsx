'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { CalendarDays, CircleUserRound, History, ListChecks, Trophy, Users } from 'lucide-react';
import { Back, Card, Lines, Metric, Row } from './DemoUi';

/**
 * Ecrãs do atleta comuns às demonstrações do convite do aluno (`StudentDemoPhone`) e da home (`ClubDemoPhone`): hoje,
 * série a série, treinos, sessões e «Eu». Os textos são os mesmos (`coach.studentLanding.phone`).
 */
export const ATHLETE_TABS = [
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
const usePhone = () => useTranslations('coach.studentLanding.phone');

export function TodayScreen({ finished, onStart, children }: { finished: boolean; onStart: () => void; children: ReactNode }) {
  const t = usePhone();
  return (
    <>
      <div className="mg-demo__top">
        <span>{t('day')}</span>
      </div>
      <p className="mg-demo__headline">{finished ? t('headlineDone') : t('headline')}</p>
      <Card title={t('workout')} side={t('duration')}>
        <Row icon title={t('e1')} sub={t('e1s')} />
        <Row icon title={t('e2')} sub={t('e2s')} />
        <Row icon title={t('e3')} sub={t('e3s')} />
      </Card>
      <button type="button" className="mg-demo__pill mg-demo__pill--main mg-demo__pill--wide" data-tap="start" onClick={onStart}>
        {finished ? t('seeWorkout') : t('start')}
      </button>
      {children}
    </>
  );
}

export function SessionScreen({ sets, total, onBack, onSet, onFinish }: { sets: number; total: number; onBack: () => void; onSet: () => void; onFinish: () => void }) {
  const t = usePhone();
  const ready = sets === total;
  return (
    <>
      <Back label={t('back')} onClick={onBack} />
      <p className="mg-demo__title">{t('e1')}</p>
      <p className="mg-demo__muted">{ready ? t('setsDone') : t('setOf', { n: sets + 1, total })}</p>
      <div className="mg-demo__metrics">
        <Metric label={t('weight')} value={t('weightValue')} unit="kg" up={t('weightUp')} />
        <Metric label={t('reps')} value="8" up={t('repsUp')} />
      </div>
      <Card title={t('sets')} side={t('lastTime')}>
        {Array.from({ length: total }, (_, i) => (
          <Row key={i} title={t('setN', { n: i + 1 })} sub={t('setText')} done={i < sets ? t('done') : undefined} side={i < sets ? undefined : t('todo')} />
        ))}
      </Card>
      <button type="button" className="mg-demo__pill mg-demo__pill--main mg-demo__pill--wide" data-tap={ready ? 'finish' : 'set'} onClick={ready ? onFinish : onSet}>
        {ready ? t('finish') : t('completeSet')}
      </button>
    </>
  );
}

export function WorkoutsScreen({ onOpen, children }: { onOpen: () => void; children?: ReactNode }) {
  const t = usePhone();
  return (
    <>
      <p className="mg-demo__title mg-demo__title--tab">{t('tabs.workouts')}</p>
      <Card title={t('program')}>
        <Row icon title={t('workout')} sub={t('wMeta')} chevron onClick={onOpen} />
        <Row icon title={t('w2')} sub={t('wMeta')} />
        <Row icon title={t('w3')} sub={t('wMeta')} />
      </Card>
      {children}
    </>
  );
}

export function SessionsScreen({ finished }: { finished: boolean }) {
  const t = usePhone();
  return (
    <>
      <p className="mg-demo__title mg-demo__title--tab">{t('tabs.sessions')}</p>
      <Card>
        {finished && <Row icon title={t('workout')} sub={t('today')} done={t('done')} />}
        <Row icon title={t('w3')} sub={t('s1')} done={t('done')} />
        <Row icon title={t('w2')} sub={t('s2')} done={t('done')} />
      </Card>
    </>
  );
}

export function MeScreen() {
  const t = usePhone();
  return (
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
  );
}
