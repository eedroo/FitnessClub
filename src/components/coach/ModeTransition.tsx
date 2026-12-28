'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import { AmbientBackground } from '@/components/shell/AmbientBackground';
import Image from 'next/image';

const LABELS = { user: 'coach.mode.toUser', coach: 'coach.mode.toCoach', admin: 'settings.admin.title', app: 'settings.admin.toApp' } as const;

/** Duração mínima da transição (com movimento reduzido, mais curta). */
export const MODE_TRANSITION_MS = 1200;
export const MODE_TRANSITION_REDUCED_MS = 400;

/**
 * Ecrã de transição ao mudar entre «Para mim» e «Como coach», e ao entrar e sair da administração (R62): fundo de orbes, o ícone da app (a marca) a entrar e o nome
 * do modo, com uma barra a carregar. Fica por cima de tudo (portal no `body`) até a página de destino abrir.
 */
export function ModeTransition({ mode }: { mode: keyof typeof LABELS }) {
  const t = useTranslations();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  if (!mounted) return null;
  return createPortal(
    <div className={`mg-mode-transition mg-mode-transition--${mode}`} role="status" aria-live="polite">
      <AmbientBackground />
      <div className="mg-mode-transition__brand">
        <span className="mg-mode-transition__mark">
          <Image src="/icons/icon-192.png" width={112} height={112} alt="" priority />
        </span>
        <span className="mg-mode-transition__name">{t('common.appName')}</span>
        <span className="mg-mode-transition__mode">{t(LABELS[mode])}</span>
      </div>
      <span className="mg-mode-transition__bar" aria-hidden="true" />
    </div>,
    document.body,
  );
}
