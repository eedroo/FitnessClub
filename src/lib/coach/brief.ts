import { z } from 'zod';
import { MAP_MUSCLES, type MapMuscle } from '@/lib/body/muscles';
import { weeklyFrequency, type TrainingProfileData } from '@/lib/fitness/profile';

/**
 * Briefing do coach antes de a IA gerar um programa: divisão, dias, minutos, ênfase, músculos em foco e notas.
 * Puro. `suggestBrief` propõe cada opção a partir da anamnese, com a razão (chave de tradução + valores).
 */
export const SPLITS = ['full_body', 'upper_lower', 'ppl', 'body_part'] as const;
export const EMPHASES = ['strength', 'hypertrophy', 'endurance', 'general'] as const;
export const BRIEF_MINUTES = [30, 45, 60, 75, 90] as const;
export type Split = (typeof SPLITS)[number];
export type Emphasis = (typeof EMPHASES)[number];

export const briefSchema = z.object({
  split: z.enum(SPLITS),
  daysPerWeek: z.number().int().min(1).max(7),
  sessionMinutes: z.number().int().min(20).max(150),
  emphasis: z.enum(EMPHASES),
  focusMuscles: z
    .array(z.string())
    .max(5)
    .transform((v) => [...new Set(v)].filter((m): m is MapMuscle => (MAP_MUSCLES as string[]).includes(m))),
  notes: z.string().trim().max(500).optional().default(''),
});
export type Brief = z.infer<typeof briefSchema>;

export interface Reason {
  key: string;
  values?: Record<string, string | number>;
}

export interface BriefSuggestion {
  brief: Brief;
  why: { split: Reason; days: Reason; minutes: Reason; emphasis: Reason; focus: Reason };
}

/** Divisão sugerida para os dias por semana e o nível. */
export function suggestSplit(days: number, level: string): { split: Split; why: Reason } {
  if (days <= 3) return { split: 'full_body', why: { key: 'fewDays', values: { n: days } } };
  if (days === 4) return { split: 'upper_lower', why: { key: 'fourDays' } };
  if (level === 'BEGINNER') return { split: 'upper_lower', why: { key: 'beginnerMany', values: { n: days } } };
  return { split: 'ppl', why: { key: 'manyDays', values: { n: days } } };
}

export function suggestEmphasis(goals: string[]): { emphasis: Emphasis; why: Reason } {
  if (goals.includes('strength')) return { emphasis: 'strength', why: { key: 'goal', values: { goal: 'strength' } } };
  if (goals.includes('hypertrophy')) return { emphasis: 'hypertrophy', why: { key: 'goal', values: { goal: 'hypertrophy' } } };
  if (goals.includes('endurance')) return { emphasis: 'endurance', why: { key: 'goal', values: { goal: 'endurance' } } };
  if (goals.includes('fat_loss')) return { emphasis: 'hypertrophy', why: { key: 'fatLoss' } };
  return { emphasis: 'general', why: { key: 'noGoal' } };
}

export function suggestBrief(profile: TrainingProfileData): BriefSuggestion {
  const given = profile.trainingDays.length || profile.daysPerWeek || 0;
  const days = given ? weeklyFrequency(profile) : 3;
  const split = suggestSplit(days, profile.level);
  const emphasis = suggestEmphasis(profile.goals);
  const minutes = profile.sessionMinutes ?? 60;
  return {
    brief: { split: split.split, daysPerWeek: days, sessionMinutes: minutes, emphasis: emphasis.emphasis, focusMuscles: profile.focusMuscles.slice(0, 5), notes: '' },
    why: {
      split: split.why,
      days: given ? { key: 'fromAnamnesis', values: { n: days } } : { key: 'noDays' },
      minutes: profile.sessionMinutes ? { key: 'fromAnamnesis', values: { n: minutes } } : { key: 'noMinutes' },
      emphasis: emphasis.why,
      focus: profile.focusMuscles.length ? { key: 'fromAnamnesis' } : { key: 'balanced' },
    },
  };
}

/** Perfil que segue para a IA com o briefing do coach por cima (dias, minutos, músculos). */
export function profileWithBrief<T extends TrainingProfileData>(profile: T, brief: Brief): T {
  return {
    ...profile,
    // Os dias fixos da anamnese só valem se baterem com a frequência escolhida pelo coach.
    trainingDays: profile.trainingDays.length === brief.daysPerWeek ? profile.trainingDays : [],
    daysPerWeek: brief.daysPerWeek,
    sessionMinutes: brief.sessionMinutes,
    focusMuscles: brief.focusMuscles,
  };
}

const SPLIT_TEXT: Record<Split, string> = {
  full_body: 'full body every session',
  upper_lower: 'upper / lower',
  ppl: 'push / pull / legs',
  body_part: 'body-part split (one or two muscle groups per day)',
};
const EMPHASIS_TEXT: Record<Emphasis, string> = {
  strength: 'strength (lower reps on the main lifts)',
  hypertrophy: 'hypertrophy (moderate reps, enough weekly sets)',
  endurance: 'muscular endurance (higher reps, shorter rest)',
  general: 'general fitness (balanced)',
};

/** Linhas do briefing para o prompt (as notas do coach vão como estão; o formulário avisa que seguem para a IA). */
export function briefPromptLines(brief: Brief): string[] {
  return [
    "Coach's brief (follow it; it overrides the person's profile where they differ):",
    `- split: ${SPLIT_TEXT[brief.split]}`,
    `- workouts per week: ${brief.daysPerWeek}`,
    `- minutes per session: ${brief.sessionMinutes}`,
    `- emphasis: ${EMPHASIS_TEXT[brief.emphasis]}`,
    `- focus muscles: ${brief.focusMuscles.join(', ') || 'balanced, none in particular'}`,
    `- coach notes: ${brief.notes || '-'}`,
  ];
}
