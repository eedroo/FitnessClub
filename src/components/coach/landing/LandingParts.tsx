import type { ReactNode } from 'react';
import Image from 'next/image';
import { ChevronDown, type LucideIcon } from 'lucide-react';

/** Cenas comuns às páginas de convite, para coach (R66) e para aluno (R67), e à home (R80). Só recebem texto já traduzido. */

/**
 * Barra de topo: a marca e o progresso. Nos convites, de propósito sem ligações nem botões (R67): criar conta e entrar
 * só aparecem no fim da página. A home (R80) passa as suas em `children`.
 */
export function LandingHeader({ appName, children }: { appName: string; children?: ReactNode }) {
  return (
    <header className="mg-clp__nav">
      <span className="mg-clp__brand">
        <Image src="/icons/icon-192.png" width={32} height={32} alt="" priority />
        <span>{appName}</span>
      </span>
      {children}
      <span className="mg-clp__progress" aria-hidden="true" />
    </header>
  );
}

export function LandingHero({
  kicker,
  lines,
  lead,
  scroll,
  phone,
  notes,
  actions,
}: {
  kicker: ReactNode;
  lines: [string, string];
  lead: string;
  scroll: string;
  phone: ReactNode;
  notes: { icon: LucideIcon; title: string; sub: string }[];
  actions?: ReactNode;
}) {
  return (
    <section className="mg-clp__hero" data-scene="hero">
      <div className="mg-clp__hero-pin">
        <div className="mg-clp__hero-copy">
          <div className="mg-clp__kicker">{kicker}</div>
          <h1 className="mg-clp__h1">
            <span className="mg-clp__line">
              <span>{lines[0]}</span>
            </span>{' '}
            <span className="mg-clp__line">
              <span>{lines[1]}</span>
            </span>
          </h1>
          <p className="mg-clp__lead">{lead}</p>
          {actions}
        </div>
        <div className="mg-clp__hero-art">
          <div className="mg-clp__tilt">{phone}</div>
          {notes.map(({ icon: Icon, title, sub }, i) => (
            <div key={i} className={`mg-clp__note mg-clp__note--n${i + 1}`} aria-hidden="true">
              <Icon size={20} strokeWidth={1.75} />
              <span>
                <strong>{title}</strong>
                <small>{sub}</small>
              </span>
            </div>
          ))}
        </div>
        <p className="mg-clp__hint">
          {scroll}
          <ChevronDown size={18} aria-hidden="true" />
        </p>
      </div>
    </section>
  );
}

/** Tudo espalhado → tudo junto. `scraps`: oito papéis soltos (as posições estão no CSS); `result`: quatro. */
export function LandingMess({ before, after, scraps, result }: { before: string; after: string; scraps: string[]; result: { icon: LucideIcon; label: string }[] }) {
  return (
    <section className="mg-clp__mess" data-scene="mess">
      <div className="mg-clp__mess-pin">
        <h2 className="mg-clp__mess-title">
          <span className="mg-clp__before">{before}</span> <span className="mg-clp__after">{after}</span>
        </h2>
        <div className="mg-clp__orbit" aria-hidden="true">
          {scraps.map((s, i) => (
            <span key={i} className={`mg-clp__scrap mg-clp__scrap--${i + 1}`}>
              {s}
            </span>
          ))}
          <span className="mg-clp__core">
            <Image src="/icons/icon-192.png" width={96} height={96} alt="" />
          </span>
        </div>
        <ul className="mg-clp__result" role="list">
          {result.map(({ icon: Icon, label }) => (
            <li key={label}>
              <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Folha clara da demonstração, que sobe por cima da cena anterior. */
export function LandingDemo({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  return (
    <section className="mg-clp__demo" id="demo" data-scene="demo" data-theme="light">
      <div className="mg-clp__wrap">
        <header className="mg-clp__head" data-reveal>
          <h2 className="mg-clp__h2">{title}</h2>
          <p className="mg-clp__lead">{lead}</p>
        </header>
        {children}
      </div>
    </section>
  );
}

/** Mosaico: dois cartões grandes (semanas a preencherem-se e texto a escrever-se), pequenos e um largo. */
export function LandingBento({
  title,
  weeks,
  typed,
  small,
  wide,
}: {
  title: string;
  weeks: { rows: number[][]; low?: number; title: string; text: string };
  typed: { icon: LucideIcon; badge: string; words: string; title: string; text: string };
  small: { icon: LucideIcon; title: string; text: string }[];
  wide: { icon: LucideIcon; title: string; text: string };
}) {
  const Wide = wide.icon;
  const Typed = typed.icon;
  return (
    <section className="mg-clp__more">
      <div className="mg-clp__wrap">
        <h2 className="mg-clp__h2" data-reveal>
          {title}
        </h2>
        <div className="mg-clp__bento">
          <article className="mg-clp__tile mg-clp__tile--alert" data-reveal>
            <div className="mg-clp__weeks" aria-hidden="true">
              {weeks.rows.map((w, r) => (
                <span key={r} data-low={r === weeks.low || undefined}>
                  {w.map((d, i) => (
                    <i key={i} data-on={d || undefined} />
                  ))}
                </span>
              ))}
            </div>
            <h3>{weeks.title}</h3>
            <p>{weeks.text}</p>
          </article>
          <article className="mg-clp__tile mg-clp__tile--ai" data-reveal>
            <div className="mg-clp__typed" aria-hidden="true">
              <small>
                <Typed size={14} /> {typed.badge}
              </small>
              <p>
                {typed.words.split(' ').map((w, i) => (
                  <span key={i} style={{ transitionDelay: `${300 + i * 70}ms` }}>
                    {w}{' '}
                  </span>
                ))}
              </p>
            </div>
            <h3>{typed.title}</h3>
            <p>{typed.text}</p>
          </article>
          {small.map(({ icon: Icon, title: tt, text }) => (
            <article key={tt} className="mg-clp__tile" data-reveal>
              <Icon size={26} strokeWidth={1.75} aria-hidden="true" />
              <h3>{tt}</h3>
              <p>{text}</p>
            </article>
          ))}
          <article className="mg-clp__tile mg-clp__tile--wide" data-reveal>
            <Wide size={26} strokeWidth={1.75} aria-hidden="true" />
            <div>
              <h3>{wide.title}</h3>
              <p>{wide.text}</p>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

/** Os passos para começar e as perguntas. `children` fica entre os dois. */
export function LandingStart({ title, steps, faqTitle, faq, children }: { children?: ReactNode; title: string; steps: { title: string; text: string }[]; faqTitle: string; faq: { q: string; a: string }[] }) {
  return (
    <section className="mg-clp__start">
      <div className="mg-clp__wrap">
        <h2 className="mg-clp__h2" data-reveal>
          {title}
        </h2>
        <ol className="mg-clp__path" role="list" data-reveal>
          {steps.map((s, i) => (
            <li key={s.title}>
              <span className="mg-clp__path-n" aria-hidden="true">
                {i + 1}
              </span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
        {children}
        <div className="mg-clp__faq" data-reveal>
          <h2 className="mg-clp__h3">{faqTitle}</h2>
          <div>
            {faq.map((f) => (
              <details key={f.q}>
                <summary>
                  {f.q}
                  <ChevronDown size={20} aria-hidden="true" />
                </summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Última cena: o portal abre-se com as ações (nos convites, só aqui). */
export function LandingFinal({ image, title, text, children, footer }: { image: ReactNode; title: string; text: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <section className="mg-clp__final" data-scene="final">
      <div className="mg-clp__final-pin">
        <div className="mg-clp__portal" aria-hidden="true" />
        <div className="mg-clp__final-copy">
          {image}
          <h2 className="mg-clp__h1">{title}</h2>
          <p className="mg-clp__lead">{text}</p>
          {children}
        </div>
        {footer && <footer className="mg-clp__footer">{footer}</footer>}
      </div>
    </section>
  );
}
