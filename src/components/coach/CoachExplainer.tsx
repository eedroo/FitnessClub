'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Check, ChevronDown, ChevronLeft, Eye, MessageCircle, Pause, Play, ShieldCheck } from 'lucide-react';
import { Avatar } from '@/components/social/Avatar';
import { Button } from '@/components/ui/Button';

const SCENES = ['connect', 'plan', 'train', 'ask', 'find'] as const;
type Scene = (typeof SCENES)[number];
/** Tempo de cada cena: dá para ler com calma; o botão de pausa para tudo (texto e animação). */
const SCENE_MS = 8500;

/**
 * Animação «o que muda com um coach» (código, não vídeo: leve, nas três línguas e nos dois temas, com o nome e a
 * foto do coach). Cinco cenas como stories: avançam sozinhas, tocar à direita/esquerda muda, «Saltar» acaba;
 * «Pausar» para a cena (e retoma de onde parou), «Voltar» repete a anterior.
 * `follow`: o aluno quis acompanhamento do que já faz (a cena do programa muda). `invite`: vista antes de ter conta
 * (página pública do convite), com a primeira cena no futuro e `doneLabel` no último botão. Com movimento reduzido,
 * sem animação.
 */
export function CoachExplainer({
  coach,
  me,
  follow,
  invite = false,
  doneLabel,
  onDone,
}: {
  coach: { name: string; avatarUrl: string | null };
  me: { name: string; avatarUrl: string | null };
  follow: boolean;
  invite?: boolean;
  doneLabel?: string;
  onDone: () => void;
}) {
  const t = useTranslations('coach.explainer');
  const [i, setI] = useState(0);
  // `paused`: o botão de pausa; `hold`: o dedo pousado na cena (como nas stories).
  const [paused, setPaused] = useState(false);
  const [hold, setHold] = useState(false);
  const last = i === SCENES.length - 1;
  const stopped = paused || hold || last;
  const go = useCallback((n: number) => setI(Math.max(0, Math.min(SCENES.length - 1, n))), []);
  // Tempo que falta da cena atual (a pausa retoma de onde parou, sem recomeçar a cena).
  const remaining = useRef(SCENE_MS);

  useEffect(() => {
    remaining.current = SCENE_MS;
  }, [i]);

  useEffect(() => {
    if (stopped) return;
    const startedAt = Date.now();
    const id = window.setTimeout(() => go(i + 1), remaining.current);
    return () => {
      window.clearTimeout(id);
      remaining.current = Math.max(0, remaining.current - (Date.now() - startedAt));
    };
  }, [i, stopped, go]);

  const scene: Scene = SCENES[i]!;
  const key = scene === 'plan' && follow ? 'follow' : scene === 'connect' && invite ? 'connectInvite' : scene;
  return (
    <div className={`mg-explainer${paused || hold ? ' mg-explainer--paused' : ''}`} role="region" aria-roledescription={t('roledesc')} aria-label={t('label', { name: coach.name })}>
      <div className="mg-explainer__bars" aria-hidden="true">
        {SCENES.map((s, n) => (
          <span key={s} className="mg-explainer__bar">
            <span
              className={`mg-explainer__fill${n < i ? ' mg-explainer__fill--done' : n === i ? ' mg-explainer__fill--now' : ''}${paused || hold ? ' mg-explainer__fill--paused' : ''}`}
              style={n === i ? { animationDuration: `${SCENE_MS}ms` } : undefined}
            />
          </span>
        ))}
      </div>
      <button type="button" className="mg-explainer__skip" onClick={onDone}>
        {t('skip')}
      </button>

      <div
        key={i}
        className="mg-explainer__stage"
        onPointerDown={() => setHold(true)}
        onPointerUp={(e) => {
          setHold(false);
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
          go(e.clientX - r.left < r.width / 3 ? i - 1 : i + 1);
        }}
        onPointerLeave={() => setHold(false)}
      >
        <div className="mg-explainer__art" aria-hidden="true">
          {scene === 'connect' && (
            <div className="mg-explainer__connect">
              <span className="mg-explainer__pop">
                <Avatar name={me.name} url={me.avatarUrl} size={72} />
              </span>
              <span className="mg-explainer__line" />
              <span className="mg-explainer__pop mg-explainer__pop--late">
                <Avatar name={coach.name} url={coach.avatarUrl} size={72} />
              </span>
            </div>
          )}
          {scene === 'plan' && !follow && (
            <div className="mg-explainer__stack">
              {['A', 'B', 'C'].map((w, n) => (
                <div key={w} className="mg-explainer__card mg-explainer__slide" style={{ animationDelay: `${300 + n * 260}ms` }}>
                  <strong>{t('art.workout', { w })}</strong>
                  <span>{t('art.exercises', { n: 5 + n })}</span>
                </div>
              ))}
              <span className="mg-explainer__chip mg-explainer__slide" style={{ animationDelay: '1200ms' }}>
                <ShieldCheck size={14} /> {t('art.byCoach', { name: coach.name })}
              </span>
            </div>
          )}
          {scene === 'plan' && follow && (
            <div className="mg-explainer__stack">
              {[0, 1].map((n) => (
                <div key={n} className="mg-explainer__card mg-explainer__slide" style={{ animationDelay: `${300 + n * 300}ms` }}>
                  <strong>{t('art.myProgram', { n: n + 1 })}</strong>
                  <span>{t('art.mine')}</span>
                </div>
              ))}
              <span className="mg-explainer__chip mg-explainer__slide" style={{ animationDelay: '1000ms' }}>
                <Eye size={14} /> {t('art.watching', { name: coach.name })}
              </span>
            </div>
          )}
          {scene === 'train' && (
            <div className="mg-explainer__stack">
              <div className="mg-explainer__card">
                <strong>{t('art.squat')}</strong>
                {[0, 1, 2].map((n) => (
                  <span key={n} className="mg-explainer__set mg-explainer__slide" style={{ animationDelay: `${300 + n * 380}ms` }}>
                    <Check size={14} /> {t('art.set', { kg: 60 + n * 2.5, reps: 8 })}
                  </span>
                ))}
              </div>
              <div className="mg-explainer__bubble mg-explainer__bubble--coach mg-explainer__slide" style={{ animationDelay: '1800ms' }}>
                {t('art.comment')}
              </div>
            </div>
          )}
          {scene === 'ask' && (
            <div className="mg-explainer__stack">
              <div className="mg-explainer__card">
                <strong>{t('art.bench')}</strong>
                <span className="mg-explainer__ask">{t('art.askCoach')}</span>
              </div>
              <div className="mg-explainer__bubble mg-explainer__slide" style={{ animationDelay: '700ms' }}>
                {t('art.question')}
              </div>
              <div className="mg-explainer__bubble mg-explainer__bubble--coach mg-explainer__slide" style={{ animationDelay: '1600ms' }}>
                <MessageCircle size={14} /> {t('art.answer')}
              </div>
            </div>
          )}
          {scene === 'find' && (
            <div className="mg-explainer__stack">
              <div className="mg-explainer__card mg-explainer__mine">
                <span className="mg-explainer__mine-head">
                  <Avatar name={coach.name} url={coach.avatarUrl} size={32} />
                  <strong>{coach.name}</strong>
                  <ChevronDown size={16} className="mg-explainer__chev" />
                </span>
                <span className="mg-explainer__mine-links">
                  <span>{t('art.messages')}</span>
                  <span>{t('art.questions')}</span>
                  <span>{t('art.profile')}</span>
                </span>
              </div>
            </div>
          )}
        </div>
        <h2 className="mg-explainer__title">{t(`scenes.${key}.title`, { name: coach.name })}</h2>
        <p className="mg-explainer__text">{t(`scenes.${key}.text`, { name: coach.name })}</p>
      </div>

      <div className="mg-explainer__actions">
        <button type="button" className="mg-explainer__ctrl" onClick={() => go(i - 1)} disabled={i === 0} aria-label={t('prev')}>
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        {!last && (
          <button type="button" className="mg-explainer__ctrl" onClick={() => setPaused((p) => !p)} aria-pressed={paused} aria-label={paused ? t('play') : t('pause')}>
            {paused ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
          </button>
        )}
        {last ? (
          <Button block onClick={onDone}>
            {doneLabel ?? t('done')}
          </Button>
        ) : (
          <Button block variant="ghost" onClick={() => go(i + 1)}>
            {t('next')}
          </Button>
        )}
      </div>
    </div>
  );
}
