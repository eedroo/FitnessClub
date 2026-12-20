import { inngest } from '../client';
import { db } from '@/lib/db';
import { dueInsights, runInsight, runProgramRequest } from '@/lib/ai/server';
import { reportJobFailure } from '../sentry';
import { runCoachProgram } from '@/lib/coach/ai';
import {
  activeLinksForMonthly,
  coachesWithStudents,
  requestCoachMonthly,
  requestCoachStudentWeekly,
  requestCoachWeekly,
  runCoachMonthly,
  runCoachStudentWeekly,
  runCoachWeekly,
} from '@/lib/coach/assistant-server';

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

/** Módulo Coach: resumo semanal do coach + retrospetivas por aluno (ficam à espera de aprovação). */
export const aiCoachWeekly = inngest.createFunction(
  { id: 'ai-coach-weekly', retries: 1, concurrency: { limit: 3 }, onFailure: reportJobFailure('ai-coach-weekly') },
  { event: 'ai/coach-weekly.requested' },
  async ({ event, step }) => step.run('generate', () => runCoachWeekly(event.data.requestId)),
);

/** Módulo Coach: relatório mensal de um aluno (só para o coach). */
export const aiCoachMonthly = inngest.createFunction(
  { id: 'ai-coach-monthly', retries: 1, concurrency: { limit: 3 }, onFailure: reportJobFailure('ai-coach-monthly') },
  { event: 'ai/coach-monthly.requested' },
  async ({ event, step }) => step.run('generate', () => runCoachMonthly(event.data.requestId)),
);

/** Módulo Coach: relatório semanal de um aluno (só para o coach). */
export const aiCoachStudentWeekly = inngest.createFunction(
  { id: 'ai-coach-student-weekly', retries: 1, concurrency: { limit: 3 }, onFailure: reportJobFailure('ai-coach-student-weekly') },
  { event: 'ai/coach-student-weekly.requested' },
  async ({ event, step }) => step.run('generate', () => runCoachStudentWeekly(event.data.requestId)),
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

/** Segunda às 7h (UTC): relatório da semana que acabou (domingo a sábado) de cada aluno ativo. */
export const aiCoachStudentWeeklyCron = inngest.createFunction(
  { id: 'ai-coach-student-weekly-cron', retries: 1, onFailure: reportJobFailure('ai-coach-student-weekly-cron') },
  { cron: 'TZ=UTC 0 7 * * 1' },
  async ({ step }) => {
    const links = await step.run('links', () => activeLinksForMonthly());
    for (const l of links) await step.run(`student-weekly-${l.coachId}-${l.studentId}`, () => requestCoachStudentWeekly(l.coachId, l.studentId));
    return { links: links.length };
  },
);
