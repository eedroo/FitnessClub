import 'server-only';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { getConfig } from '@/lib/config/server';
import { dbToAppLocale } from '@/i18n/locales';
import { FITNESS_TEMPLATES } from '@/lib/fitness/templates';
import { toProfileData, type TrainingProfileData } from '@/lib/fitness/profile';
import type { ExerciseNames } from '@/lib/fitness/library';
import { hasAi, isFakeAi } from '@/lib/ai/gemini';
import { callValidated, dispatchAi, usage } from '@/lib/ai/server';
import { AI_PROGRAM_RESPONSE_SCHEMA, PROGRAM_SYSTEM, aiProgramSchema, checkAiProgram, fakeProgram, pickCandidates, programPrompt, type AiProgram, type CandidateExercise } from '@/lib/ai/program';
import { canCoachRead } from './permissions';
import { displayName, notifyCoach } from './notify';

/**
 * IA como assistente do coach. Regras: nada chega ao aluno sem o coach aprovar (o rascunho é um programa
 * `coachDraft`, invisível ao aluno); a IA nunca recebe nome, email, peso, fotos nem respostas de saúde — só o perfil
 * de treino (objetivos, nível, equipamento, músculos, dias, minutos, pedidos); nada de dietas nem suplementos.
 */

/** Pedidos de IA do coach neste mês (UTC) e a quota da configuração. */
export async function coachAiQuota(coachId: string, now = new Date()): Promise<{ used: number; limit: number; allowed: boolean }> {
  const cfg = await getConfig();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  // As retrospetivas por aluno vêm da mesma chamada do resumo semanal: não contam à parte.
  const used = await db.aiRequest.count({ where: { coachId, createdAt: { gte: start }, status: { not: 'FAILED' }, kind: { not: 'COACH_RETRO' } } });
  return { used, limit: cfg.ai.coachMonthlyQuota, allowed: used < cfg.ai.coachMonthlyQuota };
}

export function coachAiAvailable(): boolean {
  return hasAi() || isFakeAi();
}

/** Só o perfil de treino segue para a IA (sem dados pessoais nem de saúde). Puro, exportado para os testes. */
export function aiSafeProfile(p: TrainingProfileData): TrainingProfileData {
  return {
    goals: p.goals,
    level: p.level,
    equipment: p.equipment,
    focusMuscles: p.focusMuscles,
    trainingDays: p.trainingDays,
    daysPerWeek: p.daysPerWeek,
    sessionMinutes: p.sessionMinutes,
    wishes: p.wishes,
    avoid: p.avoid,
  };
}

/** Pede um rascunho de programa (anamnese respondida ou «Pedir outro»). Devolve false sem IA ou sem quota. */
export async function requestCoachProgram(linkId: string): Promise<boolean> {
  const link = await db.coachLink.findUnique({ where: { id: linkId }, select: { id: true, coachId: true, studentId: true, status: true, consentAt: true } });
  if (!link || !canCoachRead(link.coachId, link.studentId, link) || !coachAiAvailable()) return false;
  if (!(await coachAiQuota(link.coachId)).allowed) return false;
  const row = await db.aiRequest.create({ data: { userId: link.studentId, coachId: link.coachId, kind: 'COACH_PROGRAM', facts: { linkId: link.id } }, select: { id: true } });
  await dispatchAi({ name: 'ai/coach-program.requested', data: { requestId: row.id } }, () => runCoachProgram(row.id), row.id);
  return true;
}

export async function runCoachProgram(requestId: string): Promise<'done' | 'failed' | 'skipped'> {
  const req = await db.aiRequest.findUnique({ where: { id: requestId }, select: { userId: true, coachId: true, status: true, kind: true, facts: true } });
  if (!req || req.kind !== 'COACH_PROGRAM' || req.status !== 'PENDING' || !req.coachId) return 'skipped';
  const fail = async (error: string, extra: Prisma.AiRequestUpdateInput = {}) => {
    await db.aiRequest.update({ where: { id: requestId }, data: { status: 'FAILED', error: error.slice(0, 500), finishedAt: new Date(), ...extra } });
    return 'failed' as const;
  };
  const linkId = (req.facts as { linkId?: string } | null)?.linkId;
  const link = linkId
    ? await db.coachLink.findUnique({ where: { id: linkId }, select: { id: true, coachId: true, studentId: true, status: true, consentAt: true } })
    : null;
  if (!link || link.studentId !== req.userId || !canCoachRead(req.coachId, req.userId, link)) return fail('vínculo inativo');

  const [student, profileRow, library] = await Promise.all([
    db.user.findUnique({ where: { id: req.userId }, select: { locale: true } }),
    db.trainingProfile.findUnique({ where: { userId: req.userId } }),
    db.exercise.findMany({
      where: { source: 'LIBRARY', archivedAt: null },
      select: { id: true, names: true, category: true, equipment: true, level: true, primaryMuscles: true, measure: true, images: true },
    }),
  ]);
  const locale = dbToAppLocale(student?.locale ?? 'PT_PT');
  const profile = aiSafeProfile(toProfileData(profileRow));
  const preferred = new Set(FITNESS_TEMPLATES.flatMap((t) => t.workouts.flatMap((w) => w.items.map((i) => i.exerciseId))));
  const candidates = pickCandidates(
    library.map(
      (e): CandidateExercise => ({
        id: e.id,
        name: (e.names as ExerciseNames).en ?? e.id,
        category: e.category,
        equipment: e.equipment,
        level: e.level,
        primaryMuscles: e.primaryMuscles,
        measure: e.measure,
        hasImages: e.images.length > 0,
      }),
    ),
    profile,
    preferred,
  );
  if (candidates.length < 4) return fail('poucos exercícios para o equipamento escolhido');
  const res = await callValidated(
    {
      system: `${PROGRAM_SYSTEM}\n\nThis is a DRAFT for a certified coach, who will review and edit it before the client sees it.`,
      prompt: programPrompt(profile, candidates, locale),
      schema: AI_PROGRAM_RESPONSE_SCHEMA as unknown as Record<string, unknown>,
      temperature: 0.5,
      thinkingBudget: 2048,
      fake: () => fakeProgram(candidates, locale),
    },
    (raw) => {
      const c = checkAiProgram(raw, candidates);
      return c.ok ? { ok: true, value: c.program } : c;
    },
  );
  if (!res.ok) return fail(res.reason, usage(res));
  const programId = await createDraft(res.value, link);
  await db.aiRequest.update({
    where: { id: requestId },
    data: { status: 'DONE', result: { programId } as Prisma.InputJsonValue, finishedAt: new Date(), error: null, ...usage(res) },
  });
  await notifyCoach(link.coachId, 'draftReady', `/programs/${programId}`, { name: await displayName(link.studentId) });
  return 'done';
}

/** Grava o programa da IA como rascunho do coach na conta do aluno (invisível ao aluno até ser enviado). */
export async function createDraft(program: AiProgram, link: { id: string; coachId: string; studentId: string }): Promise<string> {
  const parsed = aiProgramSchema.parse(program);
  const exIds = [...new Set(parsed.workouts.flatMap((w) => w.items.map((i) => i.exerciseId)))];
  const known = new Set((await db.exercise.findMany({ where: { id: { in: exIds }, source: 'LIBRARY' }, select: { id: true } })).map((e) => e.id));
  const agg = await db.fitnessProgram.aggregate({ where: { userId: link.studentId }, _max: { order: true } });
  const created = await db.fitnessProgram.create({
    data: {
      userId: link.studentId,
      authorId: link.coachId,
      ownerCanEdit: false,
      coachDraft: true,
      coachLinkId: link.id,
      name: parsed.name,
      description: parsed.description ?? null,
      kind: parsed.kind,
      notes: parsed.notes || null,
      notesByAi: !!parsed.notes,
      order: (agg._max.order ?? -1) + 1,
      workouts: {
        create: parsed.workouts.map((w, wi) => ({
          userId: link.studentId,
          name: w.name,
          notes: w.notes || null,
          notesByAi: !!w.notes,
          order: wi,
          items: {
            create: w.items
              .filter((i) => known.has(i.exerciseId))
              .map((i, ii) => ({
                exerciseId: i.exerciseId,
                order: ii,
                targetSets: i.sets,
                targetRepsMin: i.repsMin ?? null,
                targetRepsMax: i.repsMax ?? null,
                targetSec: i.sec ?? null,
                restSec: i.restSec ?? null,
                // A dica da IA fica no item (do coach para o aluno), não nas notas pessoais do aluno.
                notes: [i.note, i.cue].filter(Boolean).join(' ').slice(0, 280) || null,
              })),
          },
        })),
      },
    },
    select: { id: true },
  });
  return created.id;
}
