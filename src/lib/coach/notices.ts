/**
 * R56 — Avisos do coach (puro, testado). Contam o que aconteceu e não pedem nada (as tarefas estão em «Por tratar»).
 * Guardam-se onde sai o push (mesmo com as notificações desligadas): chave, dados e endereço; o texto faz-se na
 * língua do coach ao mostrar.
 */
import { formatDayMonth, formatWeekdayLong, todayInTz } from '@/lib/dates';
import { intlLocale, type AppLocale } from '@/i18n/locales';
import { weekStartOf } from '@/lib/weeks';

/** Chaves guardadas como aviso. As mensagens do chat não entram (têm o contador das Mensagens), exceto a resposta a um comentário. */
export const NOTICE_KEYS = [
  'studentTrained',
  'commentReply',
  'swapRequested',
  'ticketNew',
  'anamnesisDone',
  'formAnswered',
  'weekPlanAnswered',
  'photoSent',
  'accepted',
  'ended',
  'draftReady',
  'draftFailed',
  'retroReady',
  'weeklyReady',
  'programReview',
] as const;
export type NoticeKey = (typeof NOTICE_KEYS)[number];
export const isNoticeKey = (k: string): k is NoticeKey => (NOTICE_KEYS as readonly string[]).includes(k);

/** Dias que um aviso fica guardado. */
export const NOTICE_KEEP_DAYS = 60;

export type NoticeBucket = 'today' | 'week' | 'older';

/** Hoje, Esta semana (desde domingo) e Antes, no fuso do coach. */
export function noticeBucket(createdAt: Date, tz: string, now: Date = new Date()): NoticeBucket {
  const day = todayInTz(tz, createdAt);
  const today = todayInTz(tz, now);
  if (day === today) return 'today';
  return day >= weekStartOf(today) ? 'week' : 'older';
}

export function groupNotices<T extends { createdAt: Date }>(rows: T[], tz: string, now: Date = new Date()): { bucket: NoticeBucket; items: T[] }[] {
  const order: NoticeBucket[] = ['today', 'week', 'older'];
  return order.map((bucket) => ({ bucket, items: rows.filter((r) => noticeBucket(r.createdAt, tz, now) === bucket) })).filter((g) => g.items.length);
}

/** Dados que deixam de se mostrar quando o vínculo termina: textos das mensagens e dados de saúde. */
const PRIVATE_FIELDS = ['text', 'weight', 'grams', 'flags'];

export function noticeData(data: Record<string, unknown>, linkActive: boolean): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(data ?? {})) {
    if (!linkActive && PRIVATE_FIELDS.includes(k)) continue;
    if (typeof v === 'string' || typeof v === 'number') out[k] = v;
  }
  return out;
}

/** O que o endereço abre, para confirmar que ainda existe antes de lá ir. */
export type NoticeTarget =
  | { kind: 'session'; id: string }
  | { kind: 'program'; id: string }
  | { kind: 'ticket'; id: string }
  | { kind: 'form'; id: string }
  | { kind: 'student'; id: string }
  | { kind: 'page' };

export function noticeTarget(url: string): NoticeTarget {
  const path = url.split(/[?#]/)[0] ?? '';
  let m: RegExpMatchArray | null;
  if ((m = path.match(/^\/coach\/students\/[^/]+\/sessions\/([^/]+)$/)) || (m = path.match(/^\/sessions\/([^/]+)(\/conversation)?$/))) return { kind: 'session', id: m[1]! };
  if ((m = path.match(/^\/coach\/students\/[^/]+\/forms\/([^/]+)$/))) return { kind: 'form', id: m[1]! };
  if ((m = path.match(/^\/programs\/([^/]+)$/))) return { kind: 'program', id: m[1]! };
  if ((m = path.match(/^\/tickets\/([^/]+)$/))) return { kind: 'ticket', id: m[1]! };
  if ((m = path.match(/^\/coach\/students\/([^/]+)(\/[a-z]+)?$/))) return { kind: 'student', id: m[1]! };
  return { kind: 'page' };
}

/** Para onde vai o toque: o endereço guardado, ou os Alunos se o vínculo terminou ou a página já não existe. */
export function noticeHref(p: { url: string; linkId: string | null; linkActive: boolean; targetExists: boolean }): string {
  if (p.linkId && !p.linkActive) return '/coach/students';
  if (!p.targetExists) return '/coach/students';
  return p.url;
}

/** «Há 20 min», «Há 4 h»; noutro dia desta semana o dia da semana; antes, o dia e o mês (no fuso do coach). */
export function agoLabel(at: Date, tz: string, locale: AppLocale, now: Date = new Date()): string {
  const min = Math.max(0, Math.round((now.getTime() - at.getTime()) / 60_000));
  const rtf = new Intl.RelativeTimeFormat(intlLocale(locale), { numeric: 'always', style: 'short' });
  const cap = (x: string) => x.charAt(0).toLocaleUpperCase(intlLocale(locale)) + x.slice(1);
  const bucket = noticeBucket(at, tz, now);
  if (bucket === 'today' || min < 12 * 60) {
    if (min < 1) return cap(rtf.format(0, 'minute'));
    if (min < 60) return cap(rtf.format(-min, 'minute'));
    return cap(rtf.format(-Math.round(min / 60), 'hour'));
  }
  const day = todayInTz(tz, at);
  return bucket === 'week' ? formatWeekdayLong(day, locale) : formatDayMonth(day, locale);
}
