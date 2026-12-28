'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Bell, Check, FileText, HeartPulse, Link2, MessageCircle, Send, Sparkles } from 'lucide-react';

/** Em cada passo, quem envia: o coach ao aluno (`out`) ou o aluno ao coach (`in`). */
const STEPS = [
  { n: 1, dir: 'out', you: Link2, them: Check },
  { n: 2, dir: 'in', you: HeartPulse, them: FileText },
  { n: 3, dir: 'out', you: Sparkles, them: Send },
  { n: 4, dir: 'in', you: Bell, them: null },
  { n: 5, dir: 'out', you: MessageCircle, them: MessageCircle },
  { n: 6, dir: 'out', you: Sparkles, them: FileText },
] as const;

/**
 * «Tu e o teu aluno» (R66): seis passos presos ao scroll. Todos ficam no HTML (para os leitores de ecrã);
 * o scroll só escolhe o que está à vista. Com movimento reduzido, é uma lista normal.
 */
export function CoachFlowScene() {
  const t = useTranslations('coach.landing.flow');
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const el = ref.current;
      if (!el) return;
      const { top, height } = el.getBoundingClientRect();
      const p = -top / Math.max(1, height - window.innerHeight);
      setActive(Math.max(0, Math.min(STEPS.length - 1, Math.floor(p * STEPS.length))));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <div className="mg-flow" ref={ref} data-scene="flow">
      <div className="mg-flow__pin">
        <header className="mg-flow__head">
          <h2 className="mg-clp__h2">{t('title')}</h2>
          <p className="mg-clp__lead">{t('lead')}</p>
        </header>
        <div className="mg-flow__rail" aria-hidden="true">
          {STEPS.map((s, i) => (
            <i key={s.n} data-on={i <= active || undefined} />
          ))}
        </div>
        <ol className="mg-flow__steps">
          {STEPS.map(({ n, dir, you: You, them: Them }, i) => (
            <li key={n} className="mg-flow__step" data-state={i === active ? 'on' : i < active ? 'past' : 'next'}>
              <div className="mg-flow__text">
                <h3>{t(`s${n}.t`)}</h3>
                <p>{t(`s${n}.x`)}</p>
              </div>
              <div className="mg-flow__duo" data-dir={dir}>
                <div className="mg-flow__card mg-flow__card--you">
                  <small>{t('you')}</small>
                  <span className="mg-flow__icon" aria-hidden="true">
                    <You size={22} strokeWidth={1.75} />
                  </span>
                  <strong>{t(`s${n}.yt`)}</strong>
                  <span>{t(`s${n}.ys`)}</span>
                </div>
                <span className="mg-flow__beam" aria-hidden="true">
                  <i />
                </span>
                <div className="mg-flow__card mg-flow__card--them">
                  <small>{t('them')}</small>
                  {Them ? (
                    <span className="mg-flow__icon" aria-hidden="true">
                      <Them size={22} strokeWidth={1.75} />
                    </span>
                  ) : (
                    <span className="mg-flow__sets" aria-hidden="true">
                      {[1, 2, 3].map((s) => (
                        <i key={s}>
                          <Check size={16} />
                        </i>
                      ))}
                    </span>
                  )}
                  <strong>{t(`s${n}.tt`)}</strong>
                  <span>{t(`s${n}.ts`)}</span>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
