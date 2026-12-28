'use client';

import type { ReactNode, Ref } from 'react';
import { useTranslations } from 'next-intl';
import { Bell, Check, ClipboardList, MessageCircle, Play, Sun, Trophy, Users } from 'lucide-react';
import { DEMO_WEEKS, demoLeft, demoTab, type DemoAction, type DemoState, type DemoTab } from '@/lib/coach/landing-demo';
import { Back, Bubble, Card, Compare, Composer, Lines, Metric, PhoneFrame, Row } from './DemoUi';

const TABS: { id: DemoTab; icon: typeof Sun }[] = [
  { id: 'students', icon: Users },
  { id: 'programs', icon: ClipboardList },
  { id: 'today', icon: Sun },
  { id: 'messages', icon: MessageCircle },
];
const MUSCLES = [
  { key: 'mu1', sets: 14 },
  { key: 'mu2', sets: 12 },
  { key: 'mu3', sets: 9 },
  { key: 'mu4', sets: 6 },
] as const;
const NOOP = () => undefined;

/**
 * O telemóvel da demonstração: os ecrãs do modo coach desenhados a partir de um `DemoState`, com dados fictícios.
 * `data-tap` marca o que a reprodução automática pode tocar. `still`: só imagem (abertura da página).
 */
export function DemoPhone({
  state,
  dispatch = NOOP,
  theme = 'dark',
  still = false,
  screenRef,
  children,
}: {
  state: DemoState;
  dispatch?: (a: DemoAction) => void;
  theme?: 'light' | 'dark';
  still?: boolean;
  screenRef?: Ref<HTMLDivElement>;
  children?: ReactNode;
}) {
  const t = useTranslations('coach.landing.phone');
  const left = demoLeft(state);
  const tab = demoTab(state.screen);
  const go = (screen: DemoState['screen']) => dispatch({ type: 'go', screen });
  const comment = state.comment ?? t('commentText');
  const reply = state.reply ?? t('qReply');

  const screens: Record<DemoState['screen'], () => ReactNode> = {
    today: () => (
      <>
        <div className="mg-demo__top">
          <span>{t('day')}</span>
          <span className="mg-demo__round" aria-hidden="true">
            <Bell size={18} strokeWidth={1.75} />
          </span>
        </div>
        <p className="mg-demo__headline">{t('headline')}</p>
        <Card title={t('todo')} count={left}>
          {left === 0 && (
            <p className="mg-demo__empty">
              <Check size={18} aria-hidden="true" /> {t('allDone')}
            </p>
          )}
          {state.swap === 'open' && (
            <div className="mg-demo__item">
              <Row initials="IS" title={t('swapTitle')} sub={t('swapSub')} />
              <div className="mg-demo__pair">
                <button type="button" className="mg-demo__pill mg-demo__pill--main" data-tap="approve" onClick={() => dispatch({ type: 'swap', approve: true })}>
                  {t('approve')}
                </button>
                <button type="button" className="mg-demo__pill" onClick={() => dispatch({ type: 'swap', approve: false })}>
                  {t('reject')}
                </button>
              </div>
            </div>
          )}
          {!state.programSent && <Row initials="BL" title={t('draftTitle')} sub={t('draftSub')} action={t('open')} onClick={() => go('program')} />}
          {!state.replySent && <Row initials="TN" title={t('questionTitle')} sub={t('questionSub')} action={t('reply')} onClick={() => go('question')} />}
        </Card>
        <Card title={t('todayTitle')} side={t('todayDone')}>
          <Row
            initials="CM"
            title="Carolina Matos"
            sub={`${t('w1')}. ${state.commentSent ? t('commented') : t('toComment')}`}
            done={t('done')}
            tap="open-session"
            onClick={() => go('session')}
          />
          <Row initials="TN" title="Tiago Neves" sub={`${t('w2')}. ${t('commented')}`} done={t('done')} />
          <Row initials="IS" title="Inês Santos" sub={t('w3')} side={t('later')} />
        </Card>
      </>
    ),
    session: () => (
      <>
        <Back label={t('back')} onClick={() => go('today')} />
        <p className="mg-demo__title">{t('legs')}</p>
        <p className="mg-demo__muted">{t('byCarolina')}</p>
        <div className="mg-demo__metrics">
          <Metric label={t('sets')} value="18" up={t('setsUp')} />
          <Metric label={t('volume')} value={t('volumeValue')} unit="kg" up={t('volumeUp')} />
        </div>
        <Card title={t('vsLast')}>
          <Compare name={t('e1')} sets={t('e1s')} diff={t('e1d')} />
          <Compare name={t('e2')} sets={t('e2s')} diff={t('e2d')} />
        </Card>
        {state.commentSent ? (
          <Bubble text={comment} meta={t('sentNow')} />
        ) : (
          <Composer label={t('commentLabel')} value={comment} tap="send-comment" send={t('send')} onChange={(text) => dispatch({ type: 'write', field: 'comment', text })} onSend={() => dispatch({ type: 'sendComment' })} />
        )}
      </>
    ),
    programs: () => (
      <>
        <p className="mg-demo__title mg-demo__title--tab">{t('tabs.programs')}</p>
        {!state.programSent && (
          <Card title={t('preparing')} count={1}>
            <Row icon title={t('pName')} sub={t('pDraft')} action={t('open')} tap="open-program" onClick={() => go('program')} />
          </Card>
        )}
        <Card title={t('withStudents')}>
          {state.programSent && <Row icon title={t('pName')} sub={t('pSent')} chevron onClick={() => go('program')} />}
          <Row icon title={t('p2')} sub={t('p2s')} />
          <Row icon title={t('p3')} sub={t('p3s')} />
        </Card>
      </>
    ),
    program: () => (
      <>
        <Back label={t('back')} onClick={() => go('programs')} />
        <p className="mg-demo__title">{t('pName')}</p>
        <p className="mg-demo__muted">{state.programSent ? t('sentHint') : t('draftHint')}</p>
        <Card title={t('for')}>
          {(['wa', 'wb', 'wc'] as const).map((w) => (
            <Row key={w} icon title={t(w)} sub={t('wMeta')} />
          ))}
        </Card>
        {state.programSent ? (
          <p className="mg-demo__sent">
            <Check size={20} aria-hidden="true" /> {t('weeks', { n: state.weeks })}
          </p>
        ) : (
          <button type="button" className="mg-demo__pill mg-demo__pill--main mg-demo__pill--wide" data-tap="open-sheet" onClick={() => dispatch({ type: 'sheet', open: true })}>
            {t('sendTo')}
          </button>
        )}
      </>
    ),
    messages: () => (
      <>
        <p className="mg-demo__title mg-demo__title--tab">{t('tabs.messages')}</p>
        <Card title={t('questions')} count={state.replySent ? 0 : 1}>
          <Row initials="TN" title="Tiago Neves" sub={state.replySent ? t('answered') : t('qText')} tap="open-question" chevron onClick={() => go('question')} />
        </Card>
        <Card title={t('conversations')}>
          <Row initials="CM" title="Carolina Matos" sub={t('m1')} />
          <Row initials="IS" title="Inês Santos" sub={t('m2')} />
        </Card>
      </>
    ),
    question: () => (
      <>
        <Back label={t('back')} onClick={() => go('messages')} />
        <p className="mg-demo__title">{t('questionSub')}</p>
        <p className="mg-demo__muted">{t('qLast')}</p>
        <div className="mg-demo__bubble mg-demo__bubble--them">
          <span className="mg-demo__video" aria-hidden="true">
            <Play size={22} />
          </span>
          <small>{t('video')}</small>
          <p>{t('qText')}</p>
        </div>
        {state.replySent ? (
          <Bubble text={reply} meta={t('sentNow')} />
        ) : (
          <Composer label={t('reply')} value={reply} tap="send-reply" send={t('send')} onChange={(text) => dispatch({ type: 'write', field: 'reply', text })} onSend={() => dispatch({ type: 'sendReply' })} />
        )}
      </>
    ),
    students: () => (
      <>
        <p className="mg-demo__title mg-demo__title--tab">{t('tabs.students')}</p>
        <Card>
          <Row initials="CM" title="Carolina Matos" sub={t('st1')} dots={[0, 1, 1, 0, 2, 0, 2]} tap="open-student" onClick={() => go('student')} />
          <Row initials="TN" title="Tiago Neves" sub={t('st1')} dots={[0, 1, 1, 0, 0, 2, 0]} />
          <Row initials="IS" title="Inês Santos" sub={t('st2')} dots={[1, 0, 2, 0, 2, 0, 0]} />
          <Row initials="RD" title="Rui Dias" sub={t('st3')} side={<span className="mg-demo__warn">{t('stChip')}</span>} />
        </Card>
      </>
    ),
    student: () => (
      <>
        <Back label={t('back')} onClick={() => go('students')} />
        <div className="mg-demo__person">
          <span className="mg-demo__avatar mg-demo__avatar--lg" aria-hidden="true">
            CM
          </span>
          <div>
            <p className="mg-demo__title">Carolina Matos</p>
            <p className="mg-demo__muted">{t('since')}</p>
          </div>
        </div>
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
        <Card title={t('muscle')}>
          {MUSCLES.map((m, i) => (
            <div key={m.key} className="mg-demo__bar">
              <span>{t(m.key)}</span>
              <span>{t('nSets', { n: m.sets })}</span>
              <i aria-hidden="true">
                <b style={{ width: `${(m.sets / 14) * 100}%`, animationDelay: `${i * 90}ms` }} />
              </i>
            </div>
          ))}
        </Card>
        <Card>
          <div className="mg-demo__record">
            <Trophy size={22} strokeWidth={1.75} aria-hidden="true" />
            <Lines title={t('record')} sub={t('recordS')} />
          </div>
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
      tabs={TABS.map(({ id, icon }) => ({ id, icon, label: t(`tabs.${id}`), on: tab === id, dot: id === 'messages' && !state.replySent }))}
      onTab={(id) => go(id as DemoTab)}
      overlay={
        <>
          {state.sheet && (
            <div className="mg-demo__sheet-wrap">
              <button type="button" className="mg-demo__scrim" aria-label={t('close')} onClick={() => dispatch({ type: 'sheet', open: false })} />
              <div className="mg-demo__sheet">
                <p className="mg-demo__card-title">{t('reviewIn')}</p>
                <div className="mg-demo__weeks">
                  {DEMO_WEEKS.map((n) => (
                    <button key={n} type="button" className="mg-demo__pill" data-tap={`weeks-${n}`} aria-pressed={state.weeks === n} onClick={() => dispatch({ type: 'weeks', weeks: n })}>
                      {t('weeks', { n })}
                    </button>
                  ))}
                </div>
                <button type="button" className="mg-demo__pill mg-demo__pill--main mg-demo__pill--wide" data-tap="send-program" onClick={() => dispatch({ type: 'sendProgram' })}>
                  {t('sendTo')}
                </button>
              </div>
            </div>
          )}
          {children}
        </>
      }
    >
      {screens[state.screen]()}
    </PhoneFrame>
  );
}
