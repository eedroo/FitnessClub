import { NAV_STACK_KEY, canGoBack, readStack } from '@/lib/nav-history';

/**
 * R49: depois de fazer uma tarefa do coach (formulário, dias da semana, anamnese, foto), volta à página de onde se
 * veio; sem histórico dentro do app (link aberto de fora), vai para `fallback` (o Hoje). Só no cliente.
 */
export function goBack(router: { back: () => void; push: (href: string) => void; refresh: () => void }, fallback = '/') {
  let fromApp = false;
  try {
    fromApp = canGoBack(readStack(sessionStorage.getItem(NAV_STACK_KEY)));
  } catch {
    /* sem armazenamento: vai para o fallback */
  }
  if (fromApp) router.back();
  else router.push(fallback);
  router.refresh();
}
