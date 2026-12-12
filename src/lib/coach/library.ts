import 'server-only';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';

export const LEVELS = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'] as const;
export type Level = (typeof LEVELS)[number];

/** Programas da biblioteca do coach (não arquivados). */
export function libraryCount(coachId: string): Promise<number> {
  return db.fitnessProgram.count({ where: { userId: coachId, library: true, archivedAt: null } });
}

/**
 * Copia um programa (treinos, exercícios, guia e o porquê de cada exercício) para outro dono: da biblioteca para um
 * aluno (rascunho do coach) ou de um programa do aluno para a biblioteca. Notas pessoais do aluno não seguem.
 */
export async function copyProgram(
  sourceId: string,
  target: { userId: string; authorId: string | null; ownerCanEdit: boolean; coachDraft: boolean; coachLinkId: string | null; library: boolean; level: string | null },
): Promise<string | null> {
  const src = await db.fitnessProgram.findUnique({
    where: { id: sourceId },
    select: {
      name: true, description: true, kind: true, notes: true, notesByAi: true, guide: true,
      workouts: {
        where: { archivedAt: null },
        orderBy: { order: 'asc' },
        select: {
          name: true, notes: true, notesByAi: true, order: true,
          items: { orderBy: { order: 'asc' }, select: { exerciseId: true, order: true, targetSets: true, targetRepsMin: true, targetRepsMax: true, targetSec: true, restSec: true, notes: true, coachWhy: true } },
        },
      },
    },
  });
  if (!src) return null;
  const agg = await db.fitnessProgram.aggregate({ where: { userId: target.userId }, _max: { order: true } });
  const created = await db.fitnessProgram.create({
    data: {
      ...target,
      name: src.name,
      description: src.description,
      kind: src.kind,
      notes: src.notes,
      notesByAi: src.notesByAi,
      guide: src.guide === null ? undefined : (src.guide as Prisma.InputJsonValue),
      order: (agg._max.order ?? -1) + 1,
      workouts: {
        create: src.workouts.map((w) => ({
          userId: target.userId,
          name: w.name,
          notes: w.notes,
          notesByAi: w.notesByAi,
          order: w.order,
          items: { create: w.items },
        })),
      },
    },
    select: { id: true },
  });
  return created.id;
}
