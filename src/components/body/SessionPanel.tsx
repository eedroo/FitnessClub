'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { SkipForward, Timer } from 'lucide-react';
import { lastTimeLine, restFace, type PanelCompare, type PanelRest } from '@/lib/fitness/session-panel';
import { formatGramsAsKg } from '@/lib/weight';
import { beep } from './RestTimer';
import { formatClock, useNow } from './useNow';
import { useLoc } from './SetRow';
import { PrTrophy } from './PrTrophy';

const clock = (sec: number) => formatClock(sec).replace(/^0(\d):/, '$1:');

/**
 * R51 — Descanso e comparação no mesmo espaço do ecrã da série (substitui o `RestScreen` da R41). Duas faces com a
 * mesma altura, deslizar nativo (`scroll-snap`) e dois pontos que também se tocam. Ao guardar uma série (`restKey`
 * muda) vai para o descanso; depois não volta sozinho. No fim: som, vibração e só o fim é anunciado.
 */
export function SessionPanel({
  rest,
  restKey,
  plannedSec,
  compare,
  prKinds,
  onAdd,
  onSkip,
  onEnd,
}: {
  rest: PanelRest;
  /** Muda a cada série guardada: o painel vai para a face do descanso. */
  restKey: string | null;
  plannedSec: number;
  compare: PanelCompare | null;
  prKinds: string[];
  onAdd: (seconds: number) => void;
  onSkip: () => void;
  onEnd: () => void;
}) {
  const t = useTranslations('fitness.guided.panel');
  const trest = useTranslations('fitness.guided.rest');
  const trec = useTranslations('fitness.records');
  const loc = useLoc();
  const now = useNow(250);
  const face = restFace(rest, now.getTime(), plannedSec);
  const track = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const beeped = useRef<string | null>(null);
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;

  const go = (p: number, smooth = true) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo?.({ left: p * el.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
    setPage(p);
  };

  // Ao guardar uma série: o descanso arranca e o painel vai para a face 1.
  useEffect(() => {
    if (restKey) go(0);
  }, [restKey]);

  // Fim do descanso: som e vibração (uma vez, e só se o fim foi visto com a app aberta) e, 1,2 s depois, `onEnd`.
  // O efeito depende só de «acabou» e do `endsAt`: os ticks do relógio não o refazem (antes cancelavam o
  // temporizador a cada 250 ms e o `onEnd` nunca chegava). Desmontar, saltar, +30 s ou uma série nova limpam-no.
  const isEnded = face.kind === 'ended';
  const endsAt = rest?.endsAt ?? null;
  useEffect(() => {
    if (!isEnded || !endsAt) return;
    if (beeped.current !== endsAt) {
      beeped.current = endsAt;
      if (Date.now() - new Date(endsAt).getTime() < 3000) beep();
    }
    const id = window.setTimeout(() => onEndRef.current(), 1200);
    return () => window.clearTimeout(id);
  }, [isEnded, endsAt]);

  const onScroll = () => {
    const el = track.current;
    if (el) setPage(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
  };

  const kg = (g: number) => `${formatGramsAsKg(g, loc)} kg`;
  const fmt = (key: string, n: number) => (key === 'volume' || key === 'kgPerRep' ? kg(n) : key === 'totalSec' || key === 'secPerSet' ? t('sec', { n }) : String(n));
  const counting = face.kind === 'counting';
  const kinds = prKinds.map((k) => (trec.has(`kinds.${k}`) ? trec(`kinds.${k}`) : k)).join(', ');
  const timeLeft = counting ? clock(face.left) : null;

  return (
    <section className="mg-panel" aria-label={t('label')}>
      <p className="mg-visually-hidden" role="status" aria-live="assertive">
        {face.kind === 'ended' ? trest('ended') : ''}
      </p>
      <div ref={track} className="mg-panel__track" onScroll={onScroll}>
        {/* Face 1: descanso */}
        <div className="mg-panel__face" role="group" aria-roledescription={t('slide')} aria-label={t('rest')} aria-hidden={page !== 0} {...(page !== 0 ? { inert: '' } as object : {})}>
          <p className="mg-panel__head">
            <span className="mg-panel__title mg-panel__title--fixed">{t('rest')}</span>
            {counting && prKinds.length > 0 ? (
              // O troféu salta e o painel brilha a cada recorde novo (a chave é a série guardada); o texto diz o recorde.
              <span key={restKey ?? 'pr'} className="mg-panel__pr">
                <span aria-hidden="true">
                  <PrTrophy kinds={prKinds} fresh size={20} />
                </span>
                <span className="mg-panel__pr-text">{t('pr', { kinds })}</span>
              </span>
            ) : (
              <span className="mg-panel__meta mg-num">{face.kind === 'idle' ? t('startsOnSave') : trest('of', { time: clock(face.total) })}</span>
            )}
          </p>
          <div className="mg-panel__rest">
            {/* O tempo não é anunciado a cada segundo: só o fim, acima. */}
            <span className={`mg-panel__clock mg-num${face.kind === 'idle' ? ' mg-panel__clock--idle' : ''}`} aria-hidden="true">
              {face.kind === 'idle' ? clock(face.planned) : face.kind === 'ended' ? t('go') : clock(face.left)}
            </span>
            {counting && (
              <span className="mg-panel__actions">
                <button type="button" className="mg-panel__btn mg-num" aria-label={t('minus15Aria')} onClick={() => onAdd(-15)}>
                  −15
                </button>
                <button type="button" className="mg-panel__btn mg-num" aria-label={t('plus30Aria')} onClick={() => onAdd(30)}>
                  +30
                </button>
                <button type="button" className="mg-panel__btn" aria-label={t('skipAria')} onClick={onSkip}>
                  <SkipForward size={20} strokeWidth={2} aria-hidden="true" />
                </button>
              </span>
            )}
          </div>
          {counting && prKinds.length > 0 && <span key={`glow-${restKey}`} className="mg-panel__glow" aria-hidden="true" />}
          <span className="mg-panel__bar" aria-hidden="true">
            <span style={{ transform: `scaleX(${counting ? face.frac : face.kind === 'ended' ? 1 : 0})` }} />
          </span>
        </div>
        {/* Face 2: comparação (ou a última vez, ou primeira vez) */}
        <div className="mg-panel__face" role="group" aria-roledescription={t('slide')} aria-label={t('compare')} aria-hidden={page !== 1} {...(page !== 1 ? { inert: '' } as object : {})}>
          <p className="mg-panel__head">
            <span className="mg-panel__title">
              {compare?.kind === 'last' ? (compare.name ? t('lastOf', { name: compare.name }) : t('last')) : compare?.name ? t('compareOf', { name: compare.name }) : t('compareTitle')}
            </span>
            {timeLeft && (
              <span className="mg-panel__left mg-num">
                <Timer size={16} strokeWidth={2} aria-hidden="true" /> {timeLeft}
              </span>
            )}
          </p>
          {!compare || compare.kind === 'first' ? (
            <p className="mg-panel__empty">{t('first')}</p>
          ) : compare.kind === 'last' ? (
            <div className="mg-panel__last">
              {(() => {
                const line = lastTimeLine(compare.sets);
                const date = new Intl.DateTimeFormat(loc, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${compare.date}T00:00:00Z`));
                const n = (g: number) => formatGramsAsKg(g, loc);
                return (
                  <>
                    <span className={`mg-panel__last-sets mg-num${line.kind === 'perSet' ? ' mg-panel__last-sets--loads' : ''}`}>
                      {line.kind === 'perSet'
                        ? line.sets.map((x) => (x.weightGrams != null ? t('loadReps', { kg: n(x.weightGrams), reps: x.reps }) : String(x.reps))).join(' · ')
                        : line.sets.map((x) => (x.durationSec != null ? t('sec', { n: x.durationSec }) : String(x.reps ?? 0))).join(' · ')}
                    </span>
                    <span className="mg-panel__meta">{line.kind === 'same' ? `${kg(line.weightGrams)}, ${date}` : date}</span>
                  </>
                );
              })()}
            </div>
          ) : (
            <dl className="mg-panel__grid">
              {compare.rows.map((r) => (
                <div key={r.key} className="mg-panel__cell">
                  <dt className="mg-panel__label">{t(`rows.${r.key}`)}</dt>
                  <dd className="mg-panel__value mg-num">
                    {fmt(r.key, r.value)}{' '}
                    {r.same ? (
                      <span className="mg-panel__same">{t('same')}</span>
                    ) : (
                      <span className={`mg-panel__delta${r.delta > 0 ? ' mg-panel__delta--up' : ''}`}>
                        <span aria-hidden="true">{r.delta < 0 ? '▼' : '▲'}</span>
                        <span className="mg-visually-hidden">{r.delta < 0 ? t('down') : t('up')}</span> {fmt(r.key, Math.abs(r.delta))}
                      </span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>
      <div className="mg-panel__dots" role="group" aria-label={t('label')}>
        {[t('rest'), t('compare')].map((label, i) => (
          <button key={label} type="button" className={`mg-panel__dot${page === i ? ' mg-panel__dot--on' : ''}`} aria-label={label} aria-pressed={page === i} onClick={() => go(i)} />
        ))}
      </div>
    </section>
  );
}
