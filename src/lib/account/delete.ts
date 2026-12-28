import 'server-only';
import { del, list } from '@vercel/blob';
import { db } from '@/lib/db';
import { endLink } from '@/lib/coach/links';

/**
 * Remoção imediata de uma conta, em cascata. Usada pelo «Apagar conta» da própria pessoa e pelo admin (Admin ›
 * Utilizadores). Depois disto o email fica livre para um registo novo.
 */
export async function removeUserAccount(userId: string): Promise<void> {
  // Fotos da pessoa no Blob (publicações e perfil): best-effort antes de apagar a conta.
  await deleteUserBlobs(userId);
  // Módulo Coach: os vínculos ativos terminam antes (o outro lado é avisado; o coach fica só com as suas notas).
  const links = await db.coachLink.findMany({ where: { status: { not: 'ENDED' }, OR: [{ studentId: userId }, { coachId: userId }] }, select: { id: true } });
  for (const l of links) await endLink(l.id, userId).catch(() => false);
  // Séries e itens de treino apontam para exercícios (sem cascata, para não perder histórico ao arquivar): apagá-los
  // primeiro, senão os exercícios próprios da pessoa bloqueiam a remoção.
  await db.$transaction([
    db.sessionSet.deleteMany({ where: { userId } }),
    db.fitnessProgram.deleteMany({ where: { userId } }),
    // O nome escrito no convite para coach (R67) vai com a conta.
    db.coachSignupInvite.updateMany({ where: { usedById: userId }, data: { inviteeName: null } }),
    db.user.delete({ where: { id: userId } }),
  ]);
}

async function deleteUserBlobs(userId: string): Promise<void> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return;
  for (const prefix of [`posts/${userId}/`, `avatars/${userId}/`]) {
    try {
      let cursor: string | undefined;
      do {
        const page = await list({ prefix, cursor, limit: 1000 });
        if (page.blobs.length) await del(page.blobs.map((b) => b.url));
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
    } catch (err) {
      console.error('[account] Falha a apagar fotos do Blob:', err instanceof Error ? err.message : err);
    }
  }
}
