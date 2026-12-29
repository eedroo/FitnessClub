import 'server-only';
import { unstable_cache } from 'next/cache';
import { db } from '@/lib/db';
import { autoTrainIds } from '@/lib/bots/server';
import { hasEmail, hasPush } from '@/lib/env';
import { dayBoundsUtc, todayInTz } from '@/lib/dates';
import { exerciseName } from '@/lib/fitness/library';
import { readSignals } from './health';
import { ADMIN_TZ } from './home';
import {
  aiHealth,
  cohorts,
  dbHealth,
  funnel,
  INSTRUCTION_LOCALES,
  jobsHealth,
  missingInstructions,
  numbersSince,
  type CohortRow,
  type Funnel,
  type Health,
  type InstructionLocale,
  type NumbersUser,
} from './numbers';

/** R84 — Funil, semanas de registo e traduções: só colunas mínimas, guardado por uma hora. */
export interface AdminNumbers {
  computedAt: string;
  funnel: Funnel;
  cohorts: CohortRow[];
}

async function computeNumbers(): Promise<AdminNumbers> {
  const now = new Date();
  const since = numbersSince(now);
  const tests = await autoTrainIds();
  const human = { isBot: false, ...(tests.length && { id: { notIn: tests } }) };
  const users = await db.user.findMany({ where: { ...human, createdAt: { gte: since } }, select: { id: true, createdAt: true, timezone: true, onboardedAt: true } });
  const ids = users.map((u) => u.id);
  const [sessions, activities] = ids.length
    ? await Promise.all([
        db.fitnessSession.findMany({ where: { userId: { in: ids }, endedAt: { not: null }, sets: { some: {} } }, select: { userId: true, endedAt: true } }),
        db.activity.findMany({ where: { userId: { in: ids } }, select: { userId: true, startedAt: true } }),
      ])
    : [[], []];
  const trainings = new Map<string, Date[]>();
  const add = (id: string, at: Date) => trainings.set(id, [...(trainings.get(id) ?? []), at]);
  for (const s of sessions) add(s.userId, s.endedAt!);
  for (const a of activities) add(a.userId, a.startedAt);
  const rows: NumbersUser[] = users.map((u) => ({ id: u.id, createdAt: u.createdAt, timezone: u.timezone, onboarded: !!u.onboardedAt }));
  return { computedAt: now.toISOString(), funnel: funnel(rows, trainings, now), cohorts: cohorts(rows, trainings, now) };
}

export const adminNumbers = unstable_cache(computeNumbers, ['admin-numbers-r84'], { revalidate: 3600 });

export interface TranslationGap {
  locale: InstructionLocale;
  missing: number;
  total: number;
  top: { id: string; name: string; uses: number }[];
}

async function computeTranslations(): Promise<{ computedAt: string; gaps: TranslationGap[] }> {
  const [exercises, uses] = await Promise.all([
    db.exercise.findMany({ where: { source: 'LIBRARY', archivedAt: null }, select: { id: true, names: true, instructions: true } }),
    db.sessionSet.groupBy({ by: ['exerciseId'], _count: { _all: true } }),
  ]);
  const used = new Map(uses.map((u) => [u.exerciseId, u._count._all]));
  const withEn = exercises.filter((e) => hasEn(e.instructions));
  const gaps = INSTRUCTION_LOCALES.map((locale) => {
    const miss = exercises.filter((e) => missingInstructions(e.instructions, locale));
    const top = miss
      .map((e) => ({ id: e.id, name: exerciseName(e.names as Record<string, string>, locale === 'pt-PT' ? 'pt-PT' : 'pt-BR'), uses: used.get(e.id) ?? 0 }))
      .sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name, 'pt'))
      .slice(0, 15);
    return { locale, missing: miss.length, total: withEn.length, top };
  });
  return { computedAt: new Date().toISOString(), gaps };
}

function hasEn(instructions: unknown): boolean {
  const en = (instructions as Record<string, unknown> | null)?.en;
  return Array.isArray(en) && en.some((x) => typeof x === 'string' && x.trim());
}

export const adminTranslations = unstable_cache(computeTranslations, ['admin-translations-r84'], { revalidate: 3600 });

// ─── Estado dos serviços (ao vivo, consultas de contagem) ───────────────────────────────────────

export interface ServiceRow {
  key: 'db' | 'push' | 'jobs' | 'ai' | 'email' | 'errors';
  label: string;
  health: Health;
  detail: string;
  href?: string;
}

const ago = (d: Date, now: Date) => {
  const min = Math.max(0, Math.round((now.getTime() - d.getTime()) / 60_000));
  return min < 60 ? `${min} min` : min < 48 * 60 ? `${Math.round(min / 60)} h` : `${Math.round(min / 1440)} dias`;
};
const plural = (n: number, one: string, many: string) => `${n.toLocaleString('pt-PT')} ${n === 1 ? one : many}`;

/** Nome da variável com o endereço do projeto no Sentry (só mostra a ligação se existir). */
export const SENTRY_URL_ENV = 'ADMIN_SENTRY_URL';

export async function adminStatus(now = new Date()): Promise<ServiceRow[]> {
  let ms: number | null = null;
  try {
    const t = performance.now();
    await db.$queryRaw`SELECT 1`;
    ms = Math.round(performance.now() - t);
  } catch {
    ms = null;
  }
  const { start } = dayBoundsUtc(todayInTz(ADMIN_TZ, now), ADMIN_TZ);
  const [pushPeople, notifToday, notifMissed, pending, failedToday, signals] = await Promise.all([
    db.pushSubscription.groupBy({ by: ['userId'] }).then((r) => r.length),
    db.notificationLog.count({ where: { sentAt: { gte: start }, user: { pushSubscriptions: { some: {} } } } }),
    db.notificationLog.count({ where: { sentAt: { gte: start }, pushed: false, user: { pushSubscriptions: { some: {} } } } }),
    db.aiRequest.aggregate({ where: { status: 'PENDING' }, _count: { _all: true }, _min: { createdAt: true } }),
    db.aiRequest.count({ where: { status: 'FAILED', createdAt: { gte: start } } }),
    readSignals(),
  ]);

  const rows: ServiceRow[] = [];
  rows.push({ key: 'db', label: 'Base de dados', health: dbHealth(ms), detail: ms == null ? 'Não responde' : `Responde em ${ms} ms` });

  rows.push(
    hasPush()
      ? {
          key: 'push',
          label: 'Notificações',
          health: notifMissed > 0 ? 'warn' : 'ok',
          detail: `${plural(pushPeople, 'pessoa', 'pessoas')}, ${plural(notifMissed, 'falha', 'falhas')} hoje${notifToday ? ` em ${notifToday}` : ''}`,
        }
      : { key: 'push', label: 'Notificações', health: 'fail', detail: 'Chaves VAPID em falta: não sai nenhum aviso' },
  );

  const inngest = Boolean(process.env.INNGEST_EVENT_KEY && process.env.INNGEST_SIGNING_KEY) || (process.env.JOBS_LOCAL === '1' && !process.env.VERCEL);
  const lastJob = signals.jobs?.at ? new Date(signals.jobs.at) : null;
  const jh = jobsHealth(lastJob, inngest, now);
  rows.push({
    key: 'jobs',
    label: 'Tarefas automáticas',
    health: jh,
    detail: !inngest ? 'Inngest por configurar' : lastJob ? `Última há ${ago(lastJob, now)}` : 'Ainda nenhum sinal da tarefa de hora a hora',
  });

  const oldest = pending._min.createdAt;
  rows.push({
    key: 'ai',
    label: 'IA',
    health: aiHealth(oldest, failedToday, now),
    detail: [
      pending._count._all ? `${plural(pending._count._all, 'pedido', 'pedidos')} na fila${oldest ? ` há ${ago(oldest, now)}` : ''}` : 'Fila vazia',
      `${plural(failedToday, 'falha', 'falhas')} hoje`,
    ].join(', '),
    href: '/admin/ai',
  });

  const email = signals.email;
  const okAt = email?.okAt ? new Date(email.okAt) : null;
  const failAt = email?.failAt ? new Date(email.failAt) : null;
  rows.push(
    !hasEmail()
      ? { key: 'email', label: 'Emails', health: 'off', detail: 'Desligados (sem RESEND_API_KEY)' }
      : !okAt && !failAt
        ? { key: 'email', label: 'Emails', health: 'none', detail: 'Ligados; ainda nenhum envio registado' }
        : failAt && (!okAt || failAt > okAt)
          ? { key: 'email', label: 'Emails', health: 'warn', detail: `Última falha há ${ago(failAt, now)}: ${email?.error ?? 'erro'}` }
          : { key: 'email', label: 'Emails', health: 'ok', detail: `Último envio há ${ago(okAt!, now)}` },
  );

  const sentry = Boolean(process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN);
  const sentryUrl = process.env[SENTRY_URL_ENV];
  rows.push({
    key: 'errors',
    label: 'Erros da app',
    health: sentry ? 'none' : 'off',
    detail: sentry ? (sentryUrl ? 'Contagem no Sentry' : 'Sentry ligado; contagem só no Sentry') : 'Sentry desligado',
    href: sentry && sentryUrl?.startsWith('https://') ? sentryUrl : undefined,
  });
  return rows;
}
