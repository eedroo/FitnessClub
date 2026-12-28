'use client';

import { useEffect } from 'react';

/**
 * R65: com o teclado do iPhone aberto, o campo de escrever fica por cima do teclado e a barra de baixo esconde-se.
 * Mede a parte do ecrã tapada pelo teclado (visualViewport) e põe-na em `--kb-inset`; com teclado, `mg-kb-open` no <html>.
 * `onOpen` corre quando o teclado abre (por ex. para manter a última mensagem à vista).
 */
export function useKeyboardInset(onOpen?: () => void) {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    let open = false;
    const update = () => {
      const inset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      root.style.setProperty('--kb-inset', `${Math.round(inset)}px`);
      const now = inset > 80;
      root.classList.toggle('mg-kb-open', now);
      if (now && !open) onOpen?.();
      open = now;
    };
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    update();
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      root.classList.remove('mg-kb-open');
      root.style.removeProperty('--kb-inset');
    };
  }, [onOpen]);
}
