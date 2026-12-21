import { inngest } from '../client';
import { db } from '@/lib/db';
import { dueInsights, runInsight, runProgramRequest } from '@/lib/ai/server';
import { reportJobFailure } from '../sentry';
import { AI_RETRY_MINUTES } from '@/lib/ai/queue';
import type { AiRunResult } from '@/lib/ai/server';
import { runCoachProgram } from '@/lib/coach/ai';
import { activeLinksForMonthly, coachesWithStudents, requestCoachMonthly, requestCoachWeekly, runCoachMonthly, runCoachWeekly, runStudentRetro } from '@/lib/coach/assistant-server';

/** Passos do Inngest usados pela fila (o tipo mínimo de `step` de que `withQueue` precisa). */
interface QueueStep {
  run: <T>(id: string, fn: () => Promise<T>) => Promise<unknown>;
  sleep: (id: string, duration: string) => Promise<unknown>;
}

/**
 * Corre o job da IA e, enquanto o modelo estiver sobrecarregado ou fora do ar (`retry`), espera e volta a tentar com
 * as esperas de `AI_RETRY_MINUTES` (o `step.sleep` não ocupa nenhuma função). Esgotadas, o job grava FAILED.
 */
async function withQueue(step: QueueStep, run: () => Promise<AiRunResult>): Promise<AiRunResult> {
  for (let i = 0; ; i++) {
    const r = (await step.run(i === 0 ? 'generate' : `generate-${i}`, run)) as AiRunResult;
    if (r !== 'retry' || i >= AI_RETRY_MINUTES.length) return r;
    await step.sleep(`queue-${i}`, `${AI_RETRY_MINUTES[i]}m`);
  }
}

/** Programa pedido pela pessoa (Fase B). Na fila enquanto a IA estiver sobrecarregada; se falhar de vez, FAILED. */
export const aiProgram = inngest.createFunction(
  {
    id: 'ai-program',
    retries: 1,
    concurrency: { limit: 5 },
    onFailure: async (ctx) => {
      const requestId = (ctx.event.data.event.data as { requestId?: string }).requestId;
      if (requestId)
        await db.aiRequest.updateMany({ where: { id: requestId, status: 'PENDING' }, data: { status: 'FAILED', error: 'job falhou', finishedAt: new Date() } });
      await reportJobFailure('ai-program')(ctx);
    },
  },
  { event: 'ai/program.requested' },
  async ({ event, step }) => withQueue(step, () => runProgramRequest(event.data.requestId)),
);

/** Retrospectiva de uma semana (automática ao domingo ou pedida na app). */
export const aiInsight = inngest.createFunction(
  { id: 'ai-insight', retries: 1, concurrency: { limit: 5 }, onFailure: reportJobFailure('ai-insight') },
  { event: 'ai/insight.requested' },
  async ({ event, step }) => withQueue(step, () => runInsight(event.data.userId, event.data.weekStart, { notify: true })),
);

/**
 * De hora a hora, só ao sábado e ao domingo (UTC): a quem é domingo às 9h (em qualquer fuso, de UTC−12 a UTC+14),
 * pede a retrospectiva da semana que acabou. Nos outros dias não acorda a base de dados (o Neon conta as horas).
 */
export const aiInsightCron = inngest.createFunction(
  { id: 'ai-insight-cron', retries: 1, onFailure: reportJobFailure('ai-insight-cron') },
  { cron: 'TZ=UTC 0 * * * 6,0' },
  async ({ step }) => {
    const due = await step.run('due', () => dueInsights());
    if (due.length) await step.sendEvent('fan-out', due.map((d) => ({ name: 'ai/insight.requested' as const, data: d })));
    return { sent: due.length };
  },
);

/** Módulo Coach: rascunho de programa a partir da anamnese (o coach revê antes de o aluno ver). */
export const aiCoachProgram = inngest.createFunction(
  { id: 'ai-coach-program', retries: 1, concurrency: { limit: 5 }, onFailure: reportJobFailure('ai-coach-program') },
  { event: 'ai/coach-program.requested' },
  async ({ event, step }) => withQueue(step, () => runCoachProgram(event.data.requestId)),
);

/** Módulo Coach: resumo semanal do coach + retrospetivas por aluno (ficam à espera de aprovação). */
export const aiCoachWeekly = inngest.createFunction(
  { id: 'ai-coach-weekly', retries: 1, concurrency: { limit: 3 }, onFailure: reportJobFailure('ai-coach-weekly') },
  { event: 'ai/coach-weekly.requested' },
  async ({ event, step }) => withQueue(step, () => runCoachWeekly(event.data.requestId)),
);

/** Módulo Coach: relatório mensal de um aluno (só para o coach). */
export const aiCoachMonthly = inngest.createFunction(
  { id: 'ai-coach-monthly', retries: 1, concurrency: { limit: 3 }, onFailure: reportJobFailure('ai-coach-monthly') },
  { event: 'ai/coach-monthly.requested' },
  async ({ event, step }) => withQueue(step, () => runCoachMonthly(event.data.requestId)),
);

/** Módulo Coach: relatório da semana de um aluno, pedido na ficha (fica à espera de o coach rever e enviar). */
export const aiCoachRetro = inngest.createFunction(
  { id: 'ai-coach-retro', retries: 1, concurrency: { limit: 3 }, onFailure: reportJobFailure('ai-coach-retro') },
  { event: 'ai/coach-retro.requested' },
  async ({ event, step }) => withQueue(step, () => runStudentRetro(event.data.requestId)),
);

/** Domingo às 18h (UTC): o resumo da semana para cada coach com alunos. Uma vez por semana, não acorda o Neon mais. */
export const aiCoachWeeklyCron = inngest.createFunction(
  { id: 'ai-coach-weekly-cron', retries: 1, onFailure: reportJobFailure('ai-coach-weekly-cron') },
  { cron: 'TZ=UTC 0 18 * * 0' },
  async ({ step }) => {
    const coaches = await step.run('coaches', () => coachesWithStudents());
    for (const c of coaches) await step.run(`weekly-${c}`, () => requestCoachWeekly(c));
    return { coaches: coaches.length };
  },
);

/** Dia 1 às 7h (UTC): relatório do mês anterior de cada aluno ativo. */
export const aiCoachMonthlyCron = inngest.createFunction(
  { id: 'ai-coach-monthly-cron', retries: 1, onFailure: reportJobFailure('ai-coach-monthly-cron') },
  { cron: 'TZ=UTC 0 7 1 * *' },
  async ({ step }) => {
    const links = await step.run('links', () => activeLinksForMonthly());
    for (const l of links) await step.run(`monthly-${l.coachId}-${l.studentId}`, () => requestCoachMonthly(l.coachId, l.studentId));
    return { links: links.length };
  },
);
