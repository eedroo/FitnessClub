'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Bell, Check, Dumbbell, FileText, HeartPulse, Link2, MessageCircle, Send, Sparkles, TrendingUp, type LucideIcon } from 'lucide-react';

const COUNT = 6;
/** Em cada passo, quem envia: o coach ao aluno (`out`) ou o aluno ao coach (`in`). */
const COACH = [
  { n: 1, dir: 'out', you: Link2, them: Check },
  { n: 2, dir: 'in', you: HeartPulse, them: FileText },
  { n: 3, dir: 'out', you: Sparkles, them: Send },
  { n: 4, dir: 'in', you: Bell, them: null },
  { n: 5, dir: 'out', you: MessageCircle, them: MessageCircle },
  { n: 6, dir: 'out', you: Sparkles, them: FileText },
] as const;
/** O lado do aluno (R67): `out` é o que ele envia, `in` o que recebe do coach. */
const STUDENT = [
  { n: 1, dir: 'out', you: Link2, them: Check },
  { n: 2, dir: 'out', you: FileText, them: HeartPulse },
  { n: 3, dir: 'in', you: Dumbbell, them: Send },
  { n: 4, dir: 'out', you: null, them: Bell },
  { n: 5, dir: 'in', you: MessageCircle, them: MessageCircle },
  { n: 6, dir: 'in', you: TrendingUp, them: FileText },
] as const;

/**
 * «Tu e o teu aluno» (R66): seis passos presos ao scroll. Todos ficam no HTML (para os leitores de ecrã);
 * o scroll só escolhe o que está à vista. Com movimento reduzido, é uma lista normal. `side`: de que lado se conta;
 * `you`: o nome de quem lê, no cartão dele; `coach`: o nome do coach, nos textos do aluno (R67).
 */
export function CoachFlowScene({ side = 'coach', you, coach = '' }: { side?: 'coach' | 'student'; you?: string | null; coach?: string }) {
  const tr = useTranslations(side === 'coach' ? 'coach.landing.flow' : 'coach.studentLanding.flow');
  const t = (key: string) => tr(key, { name: coach });
  const STEPS = side === 'coach' ? COACH : STUDENT;
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const el = ref.current;
      if (!el) return;
      const { top, height } = el.getBoundingClientRect();
      const p = -top / Math.max(1, height - window.innerHeight);
      setActive(Math.max(0, Math.min(COUNT - 1, Math.floor(p * COUNT))));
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
                  <small>{you || t('you')}</small>
                  <Mark icon={You} />
                  <strong>{t(`s${n}.yt`)}</strong>
                  <span>{t(`s${n}.ys`)}</span>
                </div>
                <span className="mg-flow__beam" aria-hidden="true">
                  <i />
                </span>
                <div className="mg-flow__card mg-flow__card--them">
                  <small>{t('them')}</small>
                  <Mark icon={Them} />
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

/** O ícone do cartão; sem ícone, as três séries a ficarem feitas. */
function Mark({ icon: Icon }: { icon: LucideIcon | null }) {
  return Icon ? (
    <span className="mg-flow__icon" aria-hidden="true">
      <Icon size={22} strokeWidth={1.75} />
    </span>
  ) : (
    <span className="mg-flow__sets" aria-hidden="true">
      {[1, 2, 3].map((s) => (
        <i key={s}>
          <Check size={16} />
        </i>
      ))}
    </span>
  );
}
