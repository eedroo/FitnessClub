'use client';

import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import { BadgeCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';

/**
 * R48 — Visto azul de coach verificado (documento aprovado), sem texto; tocar abre uma folha que explica. Alvo de
 * 44 px. Com `label`, o texto fica visível ao lado (convite e consentimento, onde a pessoa decide).
 */
export function VerifiedBadge({ label = false }: { label?: boolean }) {
  const t = useTranslations('coach.verifiedBadge');
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className={`mg-verified${label ? ' mg-verified--label' : ''}`} onClick={() => ref.current?.showModal()} aria-label={label ? undefined : t('aria')}>
        <BadgeCheck size={20} strokeWidth={2} aria-hidden="true" />
        {label && <span className="mg-verified__text">{t('label')}</span>}
      </button>
      <dialog ref={ref} className="mg-body-sheet mg-verified__sheet" aria-labelledby="verified-title" onClick={(e) => e.target === ref.current && ref.current?.close()}>
        <span className="mg-verified__icon" aria-hidden="true">
          <BadgeCheck size={36} strokeWidth={1.75} />
        </span>
        <h2 id="verified-title" className="mg-body-sheet__title">
          {t('title')}
        </h2>
        <p className="mg-verified__body">{t('body')}</p>
        <Button block variant="subtle" onClick={() => ref.current?.close()}>
          {t('close')}
        </Button>
      </dialog>
    </>
  );
}
