import { addDays, compareDates, todayInTz } from '@/lib/dates';

/**
 * R83 — A casa nova do admin: separadores, «Por tratar», os números dos últimos 7 dias e as linhas da lista de
 * Pessoas. Puro (sem base): os dados entram como argumentos. Área interna, textos em pt-PT.
 */

export const ADMIN_TZ = 'Europe/Lisbon';
const DAY = 86_400_000;

// ─── Separadores ────────────────────────────────────────────────────────────────────────────────

export type AdminTab = 'home' | 'people' | 'coaches' | 'notices' | 'more';

/** Que separador acende em cada endereço; os endereços antigos continuam a funcionar e acendem o seu separador. */
const TAB_PREFIXES: [AdminTab, string[]][] = [
  ['people', ['/admin/users', '/admin/trained']],
  ['coaches', ['/admin/coaches']],
  ['notices', ['/admin/push']],
  [
    'more',
    ['/admin/more', '/admin/metrics', '/admin/styles', '/admin/features', '/admin/config', '/admin/ai', '/admin/reports', '/admin/requests', '/admin/passwords', '/admin/bots', '/admin/translations', '/admin/status', '/admin/history'],
  ],
];

export function adminTabFor(pathname: string): AdminTab {
  const path = pathname.replace(/\/+$/, '') || '/';
  for (const [tab, prefixes] of TAB_PREFIXES) if (prefixes.some((p) => path === p || path.startsWith(`${p}/`))) return tab;
  return 'home';
}

// ─── Tempos relativos ───────────────────────────────────────────────────────────────────────────

const dayOf = (d: Date, tz: string) => todayInTz(tz, d);

/** Dias de calendário (no fuso) entre `d` e `now`: 0 = hoje, 1 = ontem. */
export function daysAgo(d: Date, now: Date, tz = ADMIN_TZ): number {
  const a = dayOf(d, tz);
  const b = dayOf(now, tz);
  let n = 0;
  for (let x = a; compareDates(x, b) < 0 && n < 10_000; x = addDays(x, 1)) n++;
  return n;
}

/** «Há 40 min», «Há 3 h», «Ontem», «Há 5 dias». */
export function agoLabel(d: Date, now: Date, tz = ADMIN_TZ): string {
  const min = Math.max(0, Math.floor((now.getTime() - d.getTime()) / 60_000));
  const days = daysAgo(d, now, tz);
  if (days === 0) return min < 1 ? 'Agora' : min < 60 ? `Há ${min} min` : `Há ${Math.floor(min / 60)} h`;
  if (days === 1) return 'Ontem';
  return `Há ${days} dias`;
}

/** «hoje», «ontem», «há 5 dias» (para «A mais antiga é de …»). */
export function dayWord(d: Date, now: Date, tz = ADMIN_TZ): string {
  const days = daysAgo(d, now, tz);
  return days === 0 ? 'hoje' : days === 1 ? 'ontem' : `há ${days} dias`;
}

// ─── Por tratar ─────────────────────────────────────────────────────────────────────────────────

export interface QueueInput {
  reports: { count: number; oldest: Date | null };
  passwords: { count: number; oldest: Date | null };
  coaches: { count: number; oldest: Date | null };
  premiumRequests: number;
  coachPlanRequests: number;
  ideas: { count: number; people: number };
}

export interface QueueRow {
  key: 'reports' | 'passwords' | 'coaches' | 'plans' | 'ideas';
  label: string;
  hint: string;
  count: number;
  href: string;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** As linhas de «Por tratar», do mais urgente para o menos; só as que têm alguma coisa. */
export function queueRows(q: QueueInput, now: Date, tz = ADMIN_TZ): QueueRow[] {
  const rows: QueueRow[] = [];
  if (q.reports.count > 0)
    rows.push({ key: 'reports', label: 'Denúncias', count: q.reports.count, href: '/admin/reports', hint: q.reports.oldest ? `A mais antiga é de ${dayWord(q.reports.oldest, now, tz)}` : '' });
  if (q.passwords.count > 0)
    rows.push({ key: 'passwords', label: 'Palavras-passe', count: q.passwords.count, href: '/admin/passwords', hint: q.passwords.oldest ? agoLabel(q.passwords.oldest, now, tz) : '' });
  if (q.coaches.count > 0) {
    const days = q.coaches.oldest ? daysAgo(q.coaches.oldest, now, tz) : null;
    rows.push({
      key: 'coaches',
      label: 'Coaches por verificar',
      count: q.coaches.count,
      href: '/admin/coaches',
      hint: days === null ? 'Sem documento' : days === 0 ? 'Documento enviado hoje' : `Espera há ${plural(days, 'dia', 'dias')}`,
    });
  }
  const plans = q.premiumRequests + q.coachPlanRequests;
  if (plans > 0) {
    const parts = [q.premiumRequests ? `${q.premiumRequests} Premium` : '', q.coachPlanRequests ? `${q.coachPlanRequests} de coach` : ''].filter(Boolean);
    rows.push({ key: 'plans', label: 'Pedidos de plano', count: plans, href: q.premiumRequests ? '/admin/users#premium' : '/admin/coaches#plans', hint: parts.join(', ') });
  }
  if (q.ideas.count > 0)
    rows.push({ key: 'ideas', label: 'Ideias novas', count: q.ideas.count, href: '/admin/requests', hint: `De ${plural(q.ideas.people, 'pessoa', 'pessoas')}` });
  return rows;
}

// ─── Últimos 7 dias ─────────────────────────────────────────────────────────────────────────────

/** Um treino: sessão terminada com séries ou uma atividade. */
export interface TrainingRow {
  userId: string;
  at: Date;
}

export interface SignupRow {
  userId: string;
  createdAt: Date;
}

export interface Compare {
  cur: number;
  prev: number;
}

export interface WeekNumbers {
  newAccounts: Compare;
  trained: Compare;
  workouts: Compare;
  /** Percentagem (0–100) das contas cuja 2.ª semana (dias 7 a 13) já acabou e que treinaram nela; null sem contas. */
  returned: { cur: number | null; prev: number | null; curBase: number; prevBase: number };
}

const inRange = (d: Date, from: number, to: number) => d.getTime() >= from && d.getTime() < to;

/** Fração das contas que treinaram entre os dias 7 e 13 depois do registo. */
function returnedWeek2(cohort: SignupRow[], byUser: Map<string, Date[]>): number | null {
  if (!cohort.length) return null;
  const back = cohort.filter((s) => {
    const from = s.createdAt.getTime() + 7 * DAY;
    return (byUser.get(s.userId) ?? []).some((d) => inRange(d, from, from + 7 * DAY));
  }).length;
  return Math.round((1000 * back) / cohort.length) / 10;
}

/**
 * Os números dos últimos 7 dias contra os 7 anteriores. «Voltaram» compara as contas criadas há 14 a 20 dias (a 2.ª
 * semana delas acabou) com as criadas há 21 a 27.
 */
export function weekNumbers(signups: SignupRow[], trainings: TrainingRow[], now: Date): WeekNumbers {
  const t = now.getTime();
  const w = (n: number) => t - n * 7 * DAY;
  const between = <T,>(rows: T[], at: (r: T) => Date, from: number, to: number) => rows.filter((r) => inRange(at(r), from, to));
  const curT = between(trainings, (r) => r.at, w(1), t + 1);
  const prevT = between(trainings, (r) => r.at, w(2), w(1));
  const byUser = new Map<string, Date[]>();
  for (const r of trainings) byUser.set(r.userId, [...(byUser.get(r.userId) ?? []), r.at]);
  const cohortCur = between(signups, (s) => s.createdAt, w(3) + DAY, w(2) + DAY);
  const cohortPrev = between(signups, (s) => s.createdAt, w(4) + DAY, w(3) + DAY);
  return {
    newAccounts: { cur: between(signups, (s) => s.createdAt, w(1), t + 1).length, prev: between(signups, (s) => s.createdAt, w(2), w(1)).length },
    trained: { cur: new Set(curT.map((r) => r.userId)).size, prev: new Set(prevT.map((r) => r.userId)).size },
    workouts: { cur: curT.length, prev: prevT.length },
    returned: { cur: returnedWeek2(cohortCur, byUser), prev: returnedWeek2(cohortPrev, byUser), curBase: cohortCur.length, prevBase: cohortPrev.length },
  };
}

const pt = (n: number, digits = 0) => n.toLocaleString('pt-PT', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** «▲ 3 (33,3 %)», «▼ 2 (10,0 %)», «Igual»; sem base anterior, só a diferença. */
export function deltaLabel(c: Compare): { text: string; dir: 'up' | 'down' | 'same' } {
  const d = c.cur - c.prev;
  if (d === 0) return { text: 'Igual', dir: 'same' };
  const pct = c.prev ? ` (${pt(Math.abs((100 * d) / c.prev), 1)} %)` : '';
  return { text: `${d > 0 ? '▲' : '▼'} ${pt(Math.abs(d))}${pct}`, dir: d > 0 ? 'up' : 'down' };
}

/** «▲ 4 pontos» para percentagens. */
export function pointsLabel(cur: number | null, prev: number | null): { text: string; dir: 'up' | 'down' | 'same' } | null {
  if (cur === null || prev === null) return null;
  const d = Math.round(cur - prev);
  if (d === 0) return { text: 'Igual', dir: 'same' };
  return { text: `${d > 0 ? '▲' : '▼'} ${plural(Math.abs(d), 'ponto', 'pontos')}`, dir: d > 0 ? 'up' : 'down' };
}

// ─── Pessoas ────────────────────────────────────────────────────────────────────────────────────

export const PEOPLE_FILTERS = ['all', 'new', 'stopped', 'premium'] as const;
export type PeopleFilter = (typeof PEOPLE_FILTERS)[number];
export const PEOPLE_FILTER_LABEL: Record<PeopleFilter, string> = { all: 'Todas', new: 'Novas', stopped: 'Paradas', premium: 'Premium' };
export const STOPPED_DAYS = 14;
export const NEW_DAYS = 7;

export function parsePeopleFilter(v: string | undefined): PeopleFilter {
  return (PEOPLE_FILTERS as readonly string[]).includes(v ?? '') ? (v as PeopleFilter) : 'all';
}

/** A pesquisa: «@ana» procura só no @; o resto procura no nome, no @ e no email. */
export function parseQuery(raw: string | undefined): { text: string; handleOnly: boolean } {
  const q = (raw ?? '').trim().slice(0, 120);
  return q.startsWith('@') ? { text: q.slice(1).toLowerCase(), handleOnly: true } : { text: q, handleOnly: false };
}

/** Onde de Prisma para a lista de Pessoas (sem bots). Puro: o mesmo objeto para os mesmos argumentos. */
export function peopleWhere(filter: PeopleFilter, query: { text: string; handleOnly: boolean }, now: Date) {
  const since = (days: number) => new Date(now.getTime() - days * DAY);
  const and: Record<string, unknown>[] = [{ isBot: false }];
  if (query.text) {
    const handle = { socialProfile: { is: { handle: { contains: query.text.toLowerCase() } } } };
    and.push(
      query.handleOnly
        ? handle
        : { OR: [{ name: { contains: query.text, mode: 'insensitive' } }, { email: { contains: query.text, mode: 'insensitive' } }, handle] },
    );
  }
  if (filter === 'new') and.push({ createdAt: { gte: since(NEW_DAYS) } });
  if (filter === 'stopped') {
    // Inclui quem nunca treinou, se a conta tiver 14 dias ou mais.
    const from = since(STOPPED_DAYS);
    and.push({ createdAt: { lte: from } });
    and.push({ fitnessSessions: { none: { endedAt: { gte: from }, sets: { some: {} } } } });
    and.push({ activities: { none: { startedAt: { gte: from } } } });
  }
  if (filter === 'premium') and.push({ OR: premiumWhere(now) });
  return { AND: and };
}

/** Premium por qualquer fonte (como as métricas): liberação em vigor ou vínculo ativo a um coach. */
export function premiumWhere(now: Date) {
  return [
    { proGrants: { some: { revokedAt: null, startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] } } },
    { studentLinks: { some: { status: 'ACTIVE', consentAt: { not: null } } } },
  ];
}

/** A frase de cada pessoa na lista: «Treinou hoje, 61 treinos», «Parada há 19 dias, 14 treinos», «Conta de ontem, sem treinos». */
export function personLine(p: { createdAt: Date; lastTrainedAt: Date | null; workouts: number }, now: Date, tz = ADMIN_TZ): string {
  const total = p.workouts === 0 ? 'sem treinos' : plural(p.workouts, 'treino', 'treinos');
  if (!p.lastTrainedAt) {
    const age = daysAgo(p.createdAt, now, tz);
    return `Conta ${age === 0 ? 'de hoje' : age === 1 ? 'de ontem' : `de há ${age} dias`}, ${total}`;
  }
  const days = daysAgo(p.lastTrainedAt, now, tz);
  if (days >= STOPPED_DAYS) return `Parada há ${days} dias, ${total}`;
  return `Treinou ${days === 0 ? 'hoje' : days === 1 ? 'ontem' : `há ${days} dias`}, ${total}`;
}

export type PersonBadge = 'Premium' | 'Coach' | 'Com coach' | 'Nova';

/** No máximo uma etiqueta, a mais útil: coach, Premium, com coach, nova. */
export function personBadge(p: { coach: boolean; premium: boolean; student: boolean; createdAt: Date }, now: Date): PersonBadge | null {
  if (p.coach) return 'Coach';
  if (p.student) return 'Com coach';
  if (p.premium) return 'Premium';
  if (now.getTime() - p.createdAt.getTime() < NEW_DAYS * DAY) return 'Nova';
  return null;
}

// ─── Configuração ───────────────────────────────────────────────────────────────────────────────

/** Endereço de um grupo de `CONFIG_GROUPS` (ex.: «Coach (geral)» → «coach-geral»). */
export function configSlug(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Quantos valores de um grupo diferem da origem. */
export function changedCount(paths: string[], values: Record<string, number | boolean>, defaults: Record<string, number | boolean>): number {
  return paths.filter((p) => values[p] !== defaults[p]).length;
}

