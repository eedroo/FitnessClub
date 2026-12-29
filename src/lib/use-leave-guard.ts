'use client';

import { useEffect } from 'react';

/**
 * R63 — Sair com alterações por guardar pede confirmação: ao fechar ou recarregar a página (`beforeunload`) e ao tocar
 * num link da app (incluindo o ‹ do topo e a barra de baixo). A escuta é na fase de captura, antes do router.
 */
export function useLeaveGuard(dirty: boolean, message: string, intercept?: (a: HTMLAnchorElement) => boolean) {
  useEffect(() => {
    // R78: `intercept` trata alguns toques antes de tudo (ex.: o ‹ que volta a um passo da mesma página).
    const onIntercept = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || !intercept?.(a)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    if (intercept) document.addEventListener('click', onIntercept, true);
    if (!dirty) return () => intercept && document.removeEventListener('click', onIntercept, true);
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = message;
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank' || e.defaultPrevented) return;
      if (window.confirm(message)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('beforeunload', onUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      if (intercept) document.removeEventListener('click', onIntercept, true);
      window.removeEventListener('beforeunload', onUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [dirty, message, intercept]);
}
