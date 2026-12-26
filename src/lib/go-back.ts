import { NAV_REPLACE_KEY, NAV_STACK_KEY, canGoBack, purgePrefix, readStack, underPrefix } from '@/lib/nav-history';

type Router = { back: () => void; push: (href: string) => void; replace: (href: string) => void; refresh: () => void };

/**
 * R49: depois de fazer uma tarefa do coach (formulário, dias da semana, anamnese, foto), volta à página de onde se
 * veio; sem histórico dentro do app (link aberto de fora), vai para `fallback` (o Hoje). Só no cliente.
 */
export function goBack(router: Router, fallback = '/') {
  let fromApp = false;
  try {
    fromApp = canGoBack(readStack(sessionStorage.getItem(NAV_STACK_KEY)));
  } catch {
    /* sem armazenamento: vai para o fallback */
  }
  if (fromApp) router.back();
  else finishFlow(router, fallback);
  router.refresh();
}

/** Marca a próxima navegação como substituição (o NavTracker troca o topo da pilha em vez de empilhar). */
export function markReplace() {
  try {
    sessionStorage.setItem(NAV_REPLACE_KEY, '1');
  } catch {
    /* sem armazenamento */
  }
}

/**
 * R59: fim de um formulário com página própria (criar programa, treino, grupo, convite…): a página do resultado toma
 * o lugar do formulário, e o ‹ dela já não volta ao formulário.
 */
export function finishFlow(router: Router, href: string) {
  markReplace();
  router.replace(href);
}

/**
 * R59: depois de apagar algo (ou terminar um vínculo), sai das páginas dele. Volta à página anterior se ela não for
 * desse item; senão vai para `fallback` (a lista). As páginas do item saem da pilha do ‹.
 */
export function leaveDeleted(router: Router, prefix: string, fallback: string) {
  let stack: string[] = [];
  try {
    stack = readStack(sessionStorage.getItem(NAV_STACK_KEY));
  } catch {
    /* sem armazenamento */
  }
  const prev = stack[stack.length - 2];
  const kept = purgePrefix(stack.slice(0, -1), prefix);
  try {
    if (prev && !underPrefix(prev, prefix)) {
      sessionStorage.setItem(NAV_STACK_KEY, JSON.stringify([...kept, stack[stack.length - 1]]));
      router.back();
    } else {
      sessionStorage.setItem(NAV_STACK_KEY, JSON.stringify([...kept, prefix]));
      finishFlow(router, fallback);
    }
  } catch {
    router.replace(fallback);
  }
  router.refresh();
}

/** R59: ao trocar de modo (pessoal ↔ coach), o ‹ não atravessa para as páginas do outro modo. */
export function resetNavStack(current?: string) {
  try {
    sessionStorage.setItem(NAV_STACK_KEY, JSON.stringify(current ? [current] : []));
    sessionStorage.removeItem(NAV_REPLACE_KEY);
  } catch {
    /* sem armazenamento */
  }
}
