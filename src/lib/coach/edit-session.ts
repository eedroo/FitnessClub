import 'server-only';
import { createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { db } from '@/lib/db';

/**
 * Modo de edição do coach num programa do próprio aluno (R26). O coach abre «Editar», muda o que for preciso (no
 * programa e nos treinos) e fecha com «Concluir»: se o programa ficou diferente, o aluno é avisado.
 *
 * A sessão vive num cookie httpOnly com o programa e a impressão digital do conteúdo ao abrir. Ao fechar compara-se
 * com a de agora: apanha tudo (nomes, notas, ordem, exercícios, séries, apagados) sem precisar de `updatedAt`.
 * É só interface: as permissões de edição continuam em `programAccess`.
 */
const COOKIE = 'mg-coach-edit';
const MAX_AGE = 12 * 60 * 60; // uma sessão esquecida aberta fecha sozinha (sem aviso) ao fim de 12 h

export interface EditSession {
  programId: string;
  fingerprint: string;
}

/** Impressão digital do conteúdo do programa (programa, treinos e exercícios), ou null se não existir. */
export async function programFingerprint(programId: string): Promise<string | null> {
  const p = await db.fitnessProgram.findUnique({
    where: { id: programId },
    select: {
      name: true,
      description: true,
      notes: true,
      guide: true,
      kind: true,
      archivedAt: true,
      workouts: {
        orderBy: { id: 'asc' },
        select: {
          id: true,
          name: true,
          notes: true,
          order: true,
          archivedAt: true,
          items: {
            orderBy: { id: 'asc' },
            select: { id: true, exerciseId: true, order: true, targetSets: true, targetRepsMin: true, targetRepsMax: true, targetSec: true, restSec: true, notes: true },
          },
        },
      },
    },
  });
  return p ? createHash('sha256').update(JSON.stringify(p)).digest('hex') : null;
}

/** Sessão de edição aberta (no máximo uma de cada vez). */
export function readEditSession(): EditSession | null {
  const raw = cookies().get(COOKIE)?.value;
  if (!raw) return null;
  const [programId, fingerprint] = raw.split('.');
  return programId && fingerprint && programId.length <= 40 && /^[0-9a-f]{64}$/.test(fingerprint) ? { programId, fingerprint } : null;
}

/** O coach está a editar este programa? */
export function isEditing(programId: string): boolean {
  return readEditSession()?.programId === programId;
}

/** Só dentro de Server Actions (os cookies só se escrevem aí). */
export function writeEditSession(s: EditSession): void {
  cookies().set(COOKIE, `${s.programId}.${s.fingerprint}`, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: MAX_AGE });
}

export function clearEditSession(): void {
  cookies().delete(COOKIE);
}
