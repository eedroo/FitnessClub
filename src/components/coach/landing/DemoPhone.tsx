'use client';

import type { ReactNode, Ref } from 'react';
import { useTranslations } from 'next-intl';
import { Bell, Check, ChevronLeft, ChevronRight, ClipboardList, Dumbbell, MessageCircle, Play, Send, Sun, Trophy, Users } from 'lucide-react';
import { DEMO_WEEKS, demoLeft, demoTab, type DemoAction, type DemoState, type DemoTab } from '@/lib/coach/landing-demo';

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
    <div className="mg-demo__phone" data-theme={theme} aria-hidden={still || undefined} {...(still ? ({ inert: '' } as object) : {})}>
      <div className="mg-demo__screen" ref={screenRef}>
        <div key={state.screen} className="mg-demo__view">
          {screens[state.screen]()}
        </div>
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
        <div className="mg-demo__tabs">
          {TABS.map(({ id, icon: Icon }) => (
            <button key={id} type="button" className="mg-demo__tab" data-tap={`tab-${id}`} aria-pressed={tab === id} onClick={() => go(id)}>
              <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
              <span>{t(`tabs.${id}`)}</span>
              {id === 'messages' && !state.replySent && <i className="mg-demo__tab-dot" aria-hidden="true" />}
            </button>
          ))}
        </div>
        {children}
      </div>
    </div>
  );
}

function Card({ title, count, side, children }: { title?: string; count?: number; side?: string; children: ReactNode }) {
  return (
    <div className="mg-demo__card">
      {title && (
        <p className="mg-demo__card-title">
          <span>{title}</span>
          {!!count && (
            <span key={count} className="mg-demo__count">
              {count}
            </span>
          )}
          {side && <small>{side}</small>}
        </p>
      )}
      {children}
    </div>
  );
}

function Lines({ title, sub }: { title: string; sub: string }) {
  return (
    <span className="mg-demo__lines">
      <strong>{title}</strong>
      <small>{sub}</small>
    </span>
  );
}

/** Linha de lista. Com `onClick`, a linha inteira é o botão. */
function Row({
  initials,
  icon,
  title,
  sub,
  action,
  done,
  side,
  chevron,
  dots,
  tap,
  onClick,
}: {
  initials?: string;
  icon?: boolean;
  title: string;
  sub: string;
  action?: string;
  done?: string;
  side?: ReactNode;
  chevron?: boolean;
  dots?: number[];
  tap?: string;
  onClick?: () => void;
}) {
  const body = (
    <>
      {initials && (
        <span className="mg-demo__avatar" aria-hidden="true">
          {initials}
        </span>
      )}
      {icon && (
        <span className="mg-demo__tile" aria-hidden="true">
          <Dumbbell size={18} strokeWidth={1.75} />
        </span>
      )}
      <Lines title={title} sub={sub} />
      {dots && (
        <span className="mg-demo__dots" aria-hidden="true">
          {dots.map((d, i) => (
            <i key={i} data-dot={d} />
          ))}
        </span>
      )}
      {done && (
        <span className="mg-demo__done">
          <Check size={14} aria-hidden="true" /> {done}
        </span>
      )}
      {action && <span className="mg-demo__pill">{action}</span>}
      {side && <span className="mg-demo__side">{side}</span>}
      {chevron && <ChevronRight size={18} aria-hidden="true" />}
    </>
  );
  return onClick ? (
    <button type="button" className="mg-demo__row" data-tap={tap} onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className="mg-demo__row">{body}</div>
  );
}

function Back({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="mg-demo__round" aria-label={label} onClick={onClick}>
      <ChevronLeft size={20} aria-hidden="true" />
    </button>
  );
}

function Metric({ label, value, unit, up }: { label: string; value: string; unit?: string; up: string }) {
  return (
    <div className="mg-demo__card mg-demo__metric">
      <small>{label}</small>
      <b className="mg-num">
        {value}
        {unit && <span className="mg-unit"> {unit}</span>}
      </b>
      <em>▲ {up}</em>
    </div>
  );
}

function Compare({ name, sets, diff }: { name: string; sets: string; diff: string }) {
  return (
    <div className="mg-demo__row">
      <Lines title={name} sub={sets} />
      <em className="mg-demo__diff">{diff}</em>
    </div>
  );
}

function Bubble({ text, meta }: { text: string; meta: string }) {
  return (
    <div className="mg-demo__bubble mg-demo__bubble--me">
      <p>{text}</p>
      <small>{meta}</small>
    </div>
  );
}

function Composer({ label, value, tap, send, onChange, onSend }: { label: string; value: string; tap: string; send: string; onChange: (v: string) => void; onSend: () => void }) {
  return (
    <div className="mg-demo__composer">
      <textarea aria-label={label} rows={3} maxLength={160} value={value} onChange={(e) => onChange(e.target.value)} />
      <button type="button" className="mg-demo__send" data-tap={tap} aria-label={send} disabled={!value.trim()} onClick={onSend}>
        <Send size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
