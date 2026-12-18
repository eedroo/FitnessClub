import { db } from '@/lib/db';
import { todayInTz } from '@/lib/dates';
import { bodySummary, type BodySex, type BodySummary } from '@/lib/body/bmi';
import { mediaUrl } from '@/lib/media/private-server';
import { formatGramsAsKg } from '@/lib/weight';
import { EMPTY_BODY, type AnamnesisBodyInitial, type GoalDirection } from './anamnesis-body';

/** Valores iniciais do corpo no formulário do aluno (fotos com link assinado). */
export async function anamnesisBodyInitial(userId: string, locale: string): Promise<AnamnesisBodyInitial> {
  const [a, goal] = await Promise.all([
    db.coachAnamnesis.findUnique({
      where: { userId },
      select: {
        heightCm: true,
        birthYear: true,
        sex: true,
        beforeFrontId: true,
        beforeSideId: true,
      },
    }),
    db.bodyGoal.findUnique({
      where: { userId },
      select: { direction: true, targetGrams: true },
    }),
  ]);
  return {
    value: {
      ...EMPTY_BODY,
      heightCm: a?.heightCm ? String(a.heightCm) : '',
      age: a?.birthYear ? String(a.birthYear) : '',
      sex: a?.sex ?? null,
      goal: goal?.direction ?? null,
      targetKg: goal?.targetGrams ? formatGramsAsKg(goal.targetGrams, locale) : '',
    },
    photos: {
      front: a?.beforeFrontId ? await mediaUrl(a.beforeFrontId) : null,
      side: a?.beforeSideId ? await mediaUrl(a.beforeSideId) : null,
    },
  };
}

export interface AnamnesisBodyView {
  consent: boolean;
  heightCm: number | null;
  sex: BodySex | null;
  grams: number | null;
  goal: { direction: GoalDirection; targetGrams: number | null; weeklyRateGrams: number | null } | null;
  summary: BodySummary;
  photos: { front: string | null; side: string | null };
}

/**
 * O que o coach vê do corpo do aluno. Sem o consentimento de dados de saúde do aluno, nada (como o peso); quem chama
 * já verificou o vínculo.
 */
export async function anamnesisBodyView(studentId: string): Promise<AnamnesisBodyView> {
  const [u, a, last, goal] = await Promise.all([
    db.user.findUnique({
      where: { id: studentId },
      select: { timezone: true, wellbeingConsentAt: true },
    }),
    db.coachAnamnesis.findUnique({
      where: { userId: studentId },
      select: {
        heightCm: true,
        birthYear: true,
        sex: true,
        beforeFrontId: true,
        beforeSideId: true,
      },
    }),
    db.bodyWeightEntry.findFirst({
      where: { userId: studentId },
      orderBy: { date: 'desc' },
      select: { grams: true },
    }),
    db.bodyGoal.findUnique({
      where: { userId: studentId },
      select: { direction: true, targetGrams: true, weeklyRateGrams: true },
    }),
  ]);
  const year = Number(todayInTz(u?.timezone ?? 'UTC').slice(0, 4));
  const empty = bodySummary({
    grams: null,
    heightCm: null,
    birthYear: null,
    sex: null,
    year,
  });
  if (!u?.wellbeingConsentAt)
    return {
      consent: false,
      heightCm: null,
      sex: null,
      grams: null,
      goal: null,
      summary: empty,
      photos: { front: null, side: null },
    };
  const grams = last?.grams ?? null;
  return {
    consent: true,
    heightCm: a?.heightCm ?? null,
    sex: a?.sex ?? null,
    grams,
    goal,
    summary: bodySummary({
      grams,
      heightCm: a?.heightCm ?? null,
      birthYear: a?.birthYear ?? null,
      sex: a?.sex ?? null,
      year,
    }),
    photos: {
      front: a?.beforeFrontId ? await mediaUrl(a.beforeFrontId) : null,
      side: a?.beforeSideId ? await mediaUrl(a.beforeSideId) : null,
    },
  };
}
