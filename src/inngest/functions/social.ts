import { inngest } from '../client';
import { notifyFriendsTrained } from '@/lib/social/friendWorkout';
import { notifyCoachTrained } from '@/lib/coach/trained';
import { reportJobFailure } from '../sentry';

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
