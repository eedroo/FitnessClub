import 'server-only';
import { unstable_cache } from 'next/cache';
import { db } from '@/lib/db';
import { COACH_FLAG } from '@/lib/coach/flag';

/** O Módulo Coach está ligado para alguém (beta ou todos)? Em cache 10 min: a home é pública e não precisa de mais. */
export const coachIsOn = unstable_cache(
  async () => ((await db.featureFlag.findUnique({ where: { key: COACH_FLAG }, select: { rollout: true } }))?.rollout ?? 'HIDDEN') !== 'HIDDEN',
  ['home-coach-on'],
  { revalidate: 600 },
);
