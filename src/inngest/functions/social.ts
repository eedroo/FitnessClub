import { inngest } from '../client';
import { notifyFriendsTrained } from '@/lib/social/friendWorkout';
import { notifyCoachTrained } from '@/lib/coach/trained';
import { notifyDueReviews } from '@/lib/coach/review-server';
import { reportJobFailure } from '../sentry';
import { NOTICE_KEEP_DAYS } from '@/lib/coach/notices';
import { db } from '@/lib/db';
import { markJobRan } from '@/lib/admin/health';

/** «Fulana treinou»: avisa os amigos de quem terminou um treino (e o coach, R36). */
export const friendTrained = inngest.createFunction(
  { id: 'social-friend-trained', retries: 1, onFailure: reportJobFailure('social-friend-trained') },
  { event: 'social/friend.trained' },
  async ({ event, step }) => {
    const friends = await step.run('notify', () => notifyFriendsTrained(event.data.userId, event.data.sessionId));
    // R36: o coach do aluno (só na primeira vez que o treino termina).
    if (event.data.coach) await step.run('notify-coach', () => notifyCoachTrained(event.data.userId, event.data.sessionId));
    return friends;
  },
);

/** R54 — De hora a hora: avisa o coach dos prazos de revisão que chegaram (um aviso por prazo, no dia local do aluno). */
export const coachReviewCron = inngest.createFunction(
  { id: 'coach-review-cron', retries: 1, onFailure: reportJobFailure('coach-review-cron') },
  { cron: 'TZ=UTC 7 * * * *' },
  async ({ step }) => {
    const sent = await step.run('notify', () => notifyDueReviews());
    // R56: os avisos do coach ficam 60 dias.
    const cleared = await step.run('prune-notices', async () => (await db.coachNotice.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - NOTICE_KEEP_DAYS * 86_400_000) } } })).count);
    // R84: sinal para o estado dos serviços (é a tarefa que corre de hora a hora).
    await step.run('heartbeat', () => markJobRan('coach-review-cron'));
    return { sent, cleared };
  },
);
