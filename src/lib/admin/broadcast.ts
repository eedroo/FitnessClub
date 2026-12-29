/**
 * R85 — Escrever um aviso (puro): as páginas que um aviso pode abrir (uma lista fechada, nunca endereços livres), os
 * públicos, o texto nas três línguas e a impressão digital do texto testado.
 */

export const BROADCAST_PAGES = [
  { key: 'today', path: '/', label: 'Hoje' },
  { key: 'programs', path: '/programs', label: 'Treinos' },
  { key: 'sessions', path: '/sessions', label: 'Sessões' },
  { key: 'activities', path: '/activities', label: 'Atividades' },
  { key: 'feed', path: '/feed', label: 'Feed' },
  { key: 'ranking', path: '/ranking', label: 'Ranking' },
  { key: 'groups', path: '/groups', label: 'Grupos' },
  { key: 'achievements', path: '/achievements', label: 'Conquistas' },
  { key: 'ai', path: '/ai/new', label: 'Programa com IA' },
  { key: 'friends', path: '/friends', label: 'Amigos' },
  { key: 'settings', path: '/settings', label: 'Definições' },
  { key: 'notifications', path: '/settings/notifications', label: 'Definições › Notificações' },
] as const;
export type BroadcastPageKey = (typeof BROADCAST_PAGES)[number]['key'];
export const pagePath = (key: string): string | null => BROADCAST_PAGES.find((p) => p.key === key)?.path ?? null;

export const AUDIENCES = ['ALL', 'ATHLETES', 'COACHES', 'STOPPED'] as const;
export type Audience = (typeof AUDIENCES)[number];
export const AUDIENCE_LABEL: Record<Audience, string> = {
  ALL: 'Todos',
  ATHLETES: 'Só atletas',
  COACHES: 'Só coaches',
  STOPPED: 'Paradas há 14 dias ou mais',
};

export const BROADCAST_LOCALES = ['pt-PT', 'pt-BR', 'en'] as const;
export type BroadcastLocale = (typeof BROADCAST_LOCALES)[number];
export type BroadcastContent = Record<BroadcastLocale, { title: string; body: string }>;
export const TITLE_MAX = 60;
export const BODY_MAX = 180;

/** Língua da conta (enum do Prisma) → língua do aviso. */
export const localeOf = (l: 'PT_PT' | 'PT_BR' | 'EN'): BroadcastLocale => (l === 'PT_BR' ? 'pt-BR' : l === 'EN' ? 'en' : 'pt-PT');

/** Se pode sair agora (ou à hora marcada): pelo menos `gap` depois/antes dos outros avisos enviados ou marcados. */
export function gapProblem(at: Date, others: Date[], gap: number): Date | null {
  const close = others.find((o) => Math.abs(o.getTime() - at.getTime()) < gap);
  return close ?? null;
}

/** «Hoje às 18:00», «29/12 às 09:30» (fuso do admin) para os avisos marcados. */
export function whenLabel(d: Date, now: Date, tz = 'Europe/Lisbon'): string {
  const day = (x: Date) => x.toLocaleDateString('pt-PT', { timeZone: tz });
  const time = d.toLocaleTimeString('pt-PT', { timeZone: tz, hour: '2-digit', minute: '2-digit' });
  if (day(d) === day(now)) return `Hoje às ${time}`;
  if (day(d) === day(new Date(now.getTime() + 86_400_000))) return `Amanhã às ${time}`;
  return `${d.toLocaleDateString('pt-PT', { timeZone: tz, day: '2-digit', month: '2-digit' })} às ${time}`;
}
