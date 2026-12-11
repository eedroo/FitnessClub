import 'server-only';
import { db } from '@/lib/db';
import { translatorFor } from '@/i18n/translator';
import { findTemplate, templateAllowed } from './templates';

/** Campos do rascunho do coach (quando o modelo é copiado para a conta do aluno). */
export interface CoachDraftFields {
  authorId?: string;
  ownerCanEdit?: boolean;
  coachDraft?: boolean;
  coachLinkId?: string;
}

/** Cria um programa (com treinos e itens) a partir de um modelo, com os nomes na língua da pessoa. */
export async function copyTemplateFor(uid: string, templateId: string, extra: CoachDraftFields = {}, admin = false): Promise<string | null> {
  const tpl = findTemplate(templateId);
  if (!tpl || !templateAllowed(tpl.id, admin)) return null;
  const user = await db.user.findUnique({ where: { id: uid }, select: { locale: true } });
  const t = translatorFor(user?.locale ?? 'PT_PT');
  const existing = await db.exercise.findMany({ where: { id: { in: tpl.workouts.flatMap((w) => w.items.map((i) => i.exerciseId)) } }, select: { id: true } });
  const known = new Set(existing.map((e) => e.id));
  const agg = await db.fitnessProgram.aggregate({ where: { userId: uid }, _max: { order: true } });
  const order = (agg._max.order ?? -1) + 1;
  const program = await db.fitnessProgram.create({
    data: {
      userId: uid,
      ...extra,
      name: t(`fitness.templates.${tpl.id}.name`),
      description: t(`fitness.templates.${tpl.id}.description`),
      kind: tpl.kind,
      notes: tpl.notes ? t(`fitness.templates.${tpl.id}.notes`) : null,
      order,
      workouts: {
        create: tpl.workouts.map((w, wi) => ({
          userId: uid,
          name: t(`fitness.templates.${tpl.id}.workouts.${w.key}`),
          notes: tpl.notes ? t(`fitness.templates.${tpl.id}.workoutNotes.${w.key}`) : null,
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
              })),
          },
        })),
      },
    },
    select: { id: true },
  });
  return program.id;
}
