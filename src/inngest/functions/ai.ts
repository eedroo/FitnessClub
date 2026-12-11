import { inngest } from '../client';
import { db } from '@/lib/db';
import { dueInsights, runInsight, runProgramRequest } from '@/lib/ai/server';
import { reportJobFailure } from '../sentry';
import { runCoachProgram } from '@/lib/coach/ai';

/** Programa pedido pela pessoa (Fase B). Uma tentativa extra; se falhar de vez, o pedido fica FAILED. */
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
  async ({ event, step }) => step.run('generate', () => runProgramRequest(event.data.requestId)),
);

/** Retrospectiva de uma semana (automática ao domingo ou pedida na app). */
export const aiInsight = inngest.createFunction(
  { id: 'ai-insight', retries: 1, concurrency: { limit: 5 }, onFailure: reportJobFailure('ai-insight') },
  { event: 'ai/insight.requested' },
  async ({ event, step }) => step.run('generate', () => runInsight(event.data.userId, event.data.weekStart, { notify: true })),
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
  async ({ event, step }) => step.run('generate', () => runCoachProgram(event.data.requestId)),
);
