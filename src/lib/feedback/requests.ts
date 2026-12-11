import { z } from 'zod';

/** «Pedir funcionalidade» (puro, testado): categorias, estados e o limite diário por pessoa. */
export const REQUEST_CATEGORIES = ['TRAINING', 'COACH', 'COMMUNITY', 'OTHER'] as const;
export const REQUEST_STATUSES = ['NEW', 'PLANNED', 'DONE', 'DECLINED'] as const;
export const REQUESTS_PER_DAY = 5;

export const featureRequestSchema = z.object({
  category: z.enum(REQUEST_CATEGORIES),
  text: z.string().trim().min(10).max(1000),
  fromCoach: z.boolean().optional(),
});

export function requestBlock(sentToday: number): 'limit' | null {
  return sentToday >= REQUESTS_PER_DAY ? 'limit' : null;
}
