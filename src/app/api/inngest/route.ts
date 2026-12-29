import { serve } from 'inngest/next';
import { inngest } from '@/inngest/client';
import { fitnessRestAlert } from '@/inngest/functions/fitnessRestAlert';
import { aiCoachMonthly, aiCoachMonthlyCron, aiCoachProgram, aiCoachRetro, aiCoachWeekly, aiCoachWeeklyCron, aiInsight, aiInsightCron, aiProgram } from '@/inngest/functions/ai';
import { leagueWeekly } from '@/inngest/functions/leagues';
import { botsDaily } from '@/inngest/functions/bots';
import { coachReviewCron, friendTrained } from '@/inngest/functions/social';
import { adminBroadcastCron, adminHourly } from '@/inngest/functions/admin';

/** Endpoint do Inngest (assinado com INNGEST_SIGNING_KEY em produção). */
// Os pedidos à IA podem levar mais de um minuto (programas completos): até 5 min por passo.
export const maxDuration = 300;

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [fitnessRestAlert, aiProgram, aiCoachProgram, aiCoachWeekly, aiCoachMonthly, aiCoachRetro, aiCoachWeeklyCron, aiCoachMonthlyCron, aiInsight, aiInsightCron, leagueWeekly, botsDaily, friendTrained, coachReviewCron, adminBroadcastCron, adminHourly],
});
