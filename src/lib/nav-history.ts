/**
 * Histórico de navegação dentro do app (sessionStorage). O `document.referrer` não muda nas navegações do lado do
 * cliente do Next, por isso o "Voltar" precisa deste registo para saber se há uma página anterior no app.
 * Puro (sem DOM): recebe a pilha e devolve a nova.
 */
export const NAV_STACK_KEY = 'fc_nav_stack';
const MAX = 50;

/** Nova pilha depois de chegar a `path`: voltar a anterior tira o topo; repetir a mesma não muda; senão empilha. */
export function pushPath(stack: string[], path: string): string[] {
  if (stack[stack.length - 1] === path) return stack;
  if (stack[stack.length - 2] === path) return stack.slice(0, -1);
  return [...stack, path].slice(-MAX);
}

/** Há uma página anterior dentro do app? */
export function canGoBack(stack: string[]): boolean {
  return stack.length > 1;
}

export function readStack(raw: string | null): string[] {
  try {
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** R59: a próxima navegação substitui a página atual (fim de um formulário, item apagado), sem a empilhar. */
export const NAV_REPLACE_KEY = 'fc_nav_replace';

/** Nova pilha depois de uma navegação com `replace`: a página do topo dá lugar a `path`. */
export function replacePath(stack: string[], path: string): string[] {
  if (!stack.length) return [path];
  if (stack[stack.length - 2] === path) return stack.slice(0, -1);
  return [...stack.slice(0, -1), path];
}

/** `path` é `prefix` ou uma página dentro dele (`/programs/a` e `/programs/a/edit`, não `/programs/ab`). */
export function underPrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`);
}

/** Tira da pilha as páginas de algo que deixou de existir (programa apagado, vínculo terminado). */
export function purgePrefix(stack: string[], prefix: string): string[] {
  return stack.filter((p) => !underPrefix(p, prefix));
}

/** R59: endereços que só redirecionam (abrir um aviso, o último relatório): não são páginas para onde voltar. */
const REDIRECT_ONLY = [/^\/coach\/notices\/[^/]+$/, /^\/coach\/forms$/, /^\/coach\/tickets$/, /^\/coach-report$/, /^\/day$/];
export function isRedirectOnly(path: string): boolean {
  return REDIRECT_ONLY.some((r) => r.test(path));
}
