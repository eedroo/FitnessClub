'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { NAV_REPLACE_KEY, NAV_STACK_KEY, isRedirectOnly, pushPath, readStack, replacePath } from '@/lib/nav-history';

/**
 * Regista cada página aberta no app (para o "Voltar" regressar a ela). Sem armazenamento disponível, não faz nada.
 * R59: conta só o caminho; trocar de separador ou filtro (`?tab=`, `?list=`) não é uma página nova. Depois de
 * `markReplace` (fim de um formulário), a página nova toma o lugar da anterior, como no histórico do browser.
 */
export function NavTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (isRedirectOnly(pathname)) return;
    try {
      const stack = readStack(sessionStorage.getItem(NAV_STACK_KEY));
      const replace = sessionStorage.getItem(NAV_REPLACE_KEY) === '1';
      sessionStorage.removeItem(NAV_REPLACE_KEY);
      const next = replace ? replacePath(stack, pathname) : pushPath(stack, pathname);
      sessionStorage.setItem(NAV_STACK_KEY, JSON.stringify(next));
    } catch {
      /* modo privado ou armazenamento bloqueado */
    }
  }, [pathname]);
  return null;
}
