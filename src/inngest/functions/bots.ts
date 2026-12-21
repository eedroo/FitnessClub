import { inngest } from '../client';
import { runAutoTrainDay, runBotsDay } from '@/lib/bots/server';
import { reportJobFailure } from '../sentry';

/**
 * Bots (contas de demonstração), todos os dias ao meio-dia de Lisboa: cada um, ao acaso e ao seu ritmo, faz o treino
 * seguinte com a progressão dupla e às vezes publica. Parado enquanto estiverem ocultos no admin. A seguir, as contas de
 * teste com treinos automáticos (Admin › Bots), que não dependem dos bots estarem visíveis.
 */
export const botsDaily = inngest.createFunction(
  { id: 'bots-daily', retries: 1, onFailure: reportJobFailure('bots-daily') },
  { cron: 'TZ=Europe/Lisbon 0 12 * * *' },
  async ({ step }) => {
    const bots = await step.run('run', () => runBotsDay());
    const tests = await step.run('autotrain', () => runAutoTrainDay());
    return { bots, tests };
  },
);
