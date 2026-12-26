import { addDays, type DateISO } from '@/lib/dates';

/** R57 — «Treinos de hoje» do coach (lógica pura): feitos (por comentar / comentado), planeados por fazer (Lembrar) e treinos dos dois dias anteriores ainda por comentar. */

export interface TodayStudent {
  studentId: string;
  linkId: string;
  name: string;
  avatarUrl: string | null;
  today: DateISO; // dia local do aluno
  plannedToday: boolean;
  trainedToday: boolean;
  remindedToday: boolean;
  muted: boolean;
}

export interface TodaySession {
  id: string;
  userId: string;
  date: DateISO;
  durationSec: number;
  workout: string | null;
  comments: number;
}

interface Base {
  studentId: string;
  linkId: string;
  name: string;
  avatarUrl: string | null;
}
export type TodayWorkoutItem =
  | (Base & { kind: 'done'; sessionId: string; workout: string | null; minutes: number; commented: boolean; daysAgo: 0 | 1 | 2; planned: boolean })
  | (Base & { kind: 'planned'; workout: string | null; remind: 'ready' | 'sent' | 'muted' });

export const TODAY_WORKOUTS_VISIBLE = 3;

export function todayWorkouts(students: TodayStudent[], sessions: TodaySession[], plannedWorkout: Map<string, string | null>) {
  const items: TodayWorkoutItem[] = [];
  const later: TodayWorkoutItem[] = [];
  const earlier: TodayWorkoutItem[] = [];
  let total = 0;
  let done = 0;
  for (const s of students) {
    const base = { studentId: s.studentId, linkId: s.linkId, name: s.name, avatarUrl: s.avatarUrl };
    const mine = sessions.filter((x) => x.userId === s.studentId);
    const today = mine.filter((x) => x.date === s.today);
    if (s.plannedToday || today.length) total++;
    if (today.length) done++;
    for (const x of today)
      items.push({ ...base, kind: 'done', sessionId: x.id, workout: x.workout, minutes: Math.max(1, Math.round(x.durationSec / 60)), commented: x.comments > 0, daysAgo: 0, planned: s.plannedToday });
    if (s.plannedToday && !today.length && !s.trainedToday)
      later.push({ ...base, kind: 'planned', workout: plannedWorkout.get(s.studentId) ?? null, remind: s.muted ? 'muted' : s.remindedToday ? 'sent' : 'ready' });
    for (const back of [1, 2] as const) {
      const day = addDays(s.today, -back);
      for (const x of mine.filter((m) => m.date === day && m.comments === 0))
        earlier.push({ ...base, kind: 'done', sessionId: x.id, workout: x.workout, minutes: Math.max(1, Math.round(x.durationSec / 60)), commented: false, daysAgo: back, planned: false });
    }
  }
  // Por comentar primeiro, depois comentados, depois quem ainda não treinou, depois os dos dias anteriores por comentar.
  const doneSorted = items.sort((a, b) => Number(a.kind === 'done' && a.commented) - Number(b.kind === 'done' && b.commented));
  earlier.sort((a, b) => (a.kind === 'done' && b.kind === 'done' ? a.daysAgo - b.daysAgo : 0));
  return { items: [...doneSorted, ...later, ...earlier], total, done };
}
