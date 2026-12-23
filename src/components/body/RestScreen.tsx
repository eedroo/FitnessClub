'use client';

import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import { remainingRest } from '@/lib/fitness/session';
import { Button } from '@/components/ui/Button';
import { CompareCard, type ComparisonMap } from './CompareCard';
import { ExerciseThumb } from './ExerciseThumb';
import { PrTrophy } from './PrTrophy';
import { beep } from './RestTimer';
import { formatClock, useNow } from './useNow';

export interface RestNext {
  name: string;
  thumb: string | null;
  setNo: number;
  /** «160 kg × 11», «45 s»… */
  value: string | null;
}

const clock = (sec: number) => formatClock(sec).replace(/^0(\d):/, '$1:');

/**
 * Descanso em ecrã inteiro, a partir do `restEndsAt` (do servidor ou da fila): tempo em grande, barra, −15 s, +30 s,
 * Saltar; a comparação só com as mesmas séries, o recorde e o que vem a seguir. Fechado, fica uma pílula no topo e o
 * tempo continua. No fim: som e vibração (como antes), o leitor de ecrã ouve «Descanso terminado» e passa sozinho.
 */
export function RestScreen({
  endsAt,
  totalSec,
  open,
  compare,
  prKinds,
  next,
  onOpen,
  onClose,
  onAdd,
  onSkip,
  onEnd,
}: {
  endsAt: string;
  totalSec: number;
  open: boolean;
  compare: ComparisonMap | null;
  prKinds: string[];
  next: RestNext | null;
  onOpen: () => void;
  onClose: () => void;
  onAdd: (seconds: number) => void;
  onSkip: () => void;
  onEnd: () => void;
}) {
  const t = useTranslations('fitness.guided.rest');
  const tr = useTranslations('fitness.rest');
  const trec = useTranslations('fitness.records');
  const now = useNow(250);
  const left = remainingRest(new Date(endsAt), now);
  const done = left === 0;
  const ended = useRef<string | null>(null);

  useEffect(() => {
    if (!done || ended.current === endsAt) return;
    ended.current = endsAt;
    // Só toca se o fim foi visto com a app aberta (não ao voltar muito depois).
    if (now.getTime() - new Date(endsAt).getTime() < 3000) beep();
    const id = window.setTimeout(onEnd, 1200);
    return () => window.clearTimeout(id);
  }, [done, endsAt, now, onEnd]);

  const announce = (
    <p className="mg-visually-hidden" role="status" aria-live="assertive">
      {done ? t('ended') : ''}
    </p>
  );

  if (!open) {
    return (
      <>
        {announce}
        <button type="button" className="mg-rest-pill mg-num" onClick={onOpen}>
          {t('reopen', { time: done ? tr('go') : clock(left) })}
        </button>
      </>
    );
  }

  const frac = totalSec > 0 ? Math.min(1, Math.max(0, 1 - left / totalSec)) : 1;
  const kinds = prKinds.map((k) => (trec.has(`kinds.${k}`) ? trec(`kinds.${k}`) : k)).join(', ');
  return (
    <div className="mg-rest-screen mg-glow" role="dialog" aria-modal="true" aria-label={t('title')}>
      {announce}
      <div className="mg-rest-screen__top">
        <button type="button" className="mg-guided__icon-btn" aria-label={t('close')} onClick={onClose}>
          <X size={22} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
      <section className="mg-rest-screen__card">
        <p className="mg-rest-screen__head">
          <span>{t('title')}</span>
          <span className="mg-num">{t('of', { time: clock(totalSec) })}</span>
        </p>
        {/* O tempo não é anunciado a cada segundo: só o fim, acima. */}
        <p className="mg-rest-screen__count mg-num" aria-hidden="true">
          {done ? tr('go') : clock(left)}
        </p>
        <span className="mg-rest-screen__bar" aria-hidden="true">
          <span style={{ transform: `scaleX(${frac})` }} />
        </span>
        <div className="mg-rest-screen__actions">
          <Button variant="subtle" onClick={() => onAdd(-15)} disabled={done}>
            {tr('minus15')}
          </Button>
          <Button variant="subtle" onClick={() => onAdd(30)} disabled={done}>
            {tr('plus30')}
          </Button>
          <Button variant="subtle" onClick={onSkip}>
            {tr('skip')}
          </Button>
        </div>
      </section>
      {prKinds.length > 0 && (
        <p className="mg-rest-screen__pr">
          <PrTrophy kinds={prKinds} fresh size={28} /> {t('pr', { kinds })}
        </p>
      )}
      {compare && <CompareCard comparison={compare} />}
      {next && (
        <section className="mg-rest-screen__next">
          <ExerciseThumb src={next.thumb} className="mg-rest-screen__thumb" />
          <span className="mg-rest-screen__next-text">
            <span className="mg-rest-screen__next-label">{t('next')}</span>
            <span className="mg-rest-screen__next-name">{t('nextSet', { name: next.name, n: next.setNo })}</span>
            {next.value && <span className="mg-rest-screen__next-value mg-num">{next.value}</span>}
          </span>
        </section>
      )}
    </div>
  );
}
