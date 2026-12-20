import { serve } from 'inngest/next';
import { inngest } from '@/inngest/client';
import { fitnessRestAlert } from '@/inngest/functions/fitnessRestAlert';
import {
  aiCoachMonthly,
  aiCoachMonthlyCron,
  aiCoachProgram,
  aiCoachStudentWeekly,
  aiCoachStudentWeeklyCron,
  aiCoachWeekly,
  aiCoachWeeklyCron,
  aiInsight,
  aiInsightCron,
  aiProgram,
} from '@/inngest/functions/ai';
import { leagueWeekly } from '@/inngest/functions/leagues';
import { botsDaily } from '@/inngest/functions/bots';
import { friendTrained } from '@/inngest/functions/social';

/** Endpoint do Inngest (assinado com INNGEST_SIGNING_KEY em produção). */
// Os pedidos à IA podem levar mais de um minuto (programas completos): até 5 min por passo.
export const maxDuration = 300;

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [fitnessRestAlert, aiProgram, aiCoachProgram, aiCoachWeekly, aiCoachMonthly, aiCoachStudentWeekly, aiCoachWeeklyCron, aiCoachMonthlyCron, aiCoachStudentWeeklyCron, aiInsight, aiInsightCron, leagueWeekly, botsDaily, friendTrained],
});
