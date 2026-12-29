'use client';

import type { ReactNode, Ref } from 'react';
import Image from 'next/image';
import { Check, ChevronLeft, ChevronRight, Dumbbell, Send, type LucideIcon } from 'lucide-react';

/** Peças dos telemóveis de demonstração (`DemoPhone` e `StudentDemoPhone`): só desenho, com dados fictícios. */

/** A moldura do telemóvel: ecrã, separadores e o que fica por cima (folha, dedo). `still`: só imagem. */
export function PhoneFrame({
  theme,
  still,
  screen,
  screenRef,
  tabs,
  onTab,
  children,
  overlay,
}: {
  theme: 'light' | 'dark';
  still: boolean;
  screen: string;
  screenRef?: Ref<HTMLDivElement>;
  tabs: { id: string; label: string; icon: LucideIcon; on: boolean; dot?: boolean }[];
  onTab: (id: string) => void;
  children: ReactNode;
  overlay?: ReactNode;
}) {
  return (
    <div className="mg-demo__phone" data-theme={theme} aria-hidden={still || undefined} {...(still ? ({ inert: '' } as object) : {})}>
      <div className="mg-demo__screen" ref={screenRef}>
        <div key={screen} className="mg-demo__view">
          {children}
        </div>
        <div className="mg-demo__tabs">
          {tabs.map(({ id, label, icon: Icon, on, dot }) => (
            <button key={id} type="button" className="mg-demo__tab" data-tap={`tab-${id}`} aria-pressed={on} onClick={() => onTab(id)}>
              <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
              <span>{label}</span>
              {dot && <i className="mg-demo__tab-dot" aria-hidden="true" />}
            </button>
          ))}
        </div>
        {overlay}
      </div>
    </div>
  );
}

export function Card({ title, count, side, children }: { title?: string; count?: number; side?: string; children: ReactNode }) {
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

export function Lines({ title, sub }: { title: string; sub: string }) {
  return (
    <span className="mg-demo__lines">
      <strong>{title}</strong>
      <small>{sub}</small>
    </span>
  );
}

/** Linha de lista. Com `onClick`, a linha inteira é o botão. */
export function Row({
  initials,
  icon,
  lead,
  art,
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
  /** Outro ícone no quadrado, em vez do haltere. */
  lead?: ReactNode;
  /** Imagem de uma medalha (`public/game`). */
  art?: string;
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
      {(icon || lead) && (
        <span className="mg-demo__tile" aria-hidden="true">
          {lead ?? <Dumbbell size={18} strokeWidth={1.75} />}
        </span>
      )}
      {art && <Image src={art} width={40} height={40} alt="" />}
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

export function Back({ label, tap, onClick }: { label: string; tap?: string; onClick: () => void }) {
  return (
    <button type="button" className="mg-demo__round" data-tap={tap} aria-label={label} onClick={onClick}>
      <ChevronLeft size={20} aria-hidden="true" />
    </button>
  );
}

export function Metric({ label, value, unit, up }: { label: string; value: string; unit?: string; up: string }) {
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

export function Compare({ name, sets, diff }: { name: string; sets: string; diff: string }) {
  return (
    <div className="mg-demo__row">
      <Lines title={name} sub={sets} />
      <em className="mg-demo__diff">{diff}</em>
    </div>
  );
}

export function Bubble({ text, meta }: { text: string; meta: string }) {
  return (
    <div className="mg-demo__bubble mg-demo__bubble--me">
      <p>{text}</p>
      <small>{meta}</small>
    </div>
  );
}

export function Composer({ label, value, tap, send, onChange, onSend }: { label: string; value: string; tap: string; send: string; onChange: (v: string) => void; onSend: () => void }) {
  return (
    <div className="mg-demo__composer">
      <textarea aria-label={label} rows={3} maxLength={160} value={value} onChange={(e) => onChange(e.target.value)} />
      <button type="button" className="mg-demo__send" data-tap={tap} aria-label={send} disabled={!value.trim()} onClick={onSend}>
        <Send size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
