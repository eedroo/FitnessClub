import 'server-only';
import { canCoachRead, canCoachSeeWeight, canReadChatArchive } from '@/lib/coach/permissions';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { del, get } from '@vercel/blob';
import type { MediaFile } from '@prisma/client';
import { db } from '@/lib/db';
import { isAdminEmail } from '@/lib/admin';
import { getConfig } from '@/lib/config/server';
import { signMediaUrl } from './private';

/**
 * Onde vivem os ficheiros privados:
 * - `private`: store privado do Vercel Blob (`BLOB_PRIVATE_READ_WRITE_TOKEN`) — o recomendado;
 * - `public`: sem store privado, cai no store das fotos com caminho aleatório, servido só por proxy (ver DECISIONS);
 * - `local`: desenvolvimento sem Blob (pasta `.data/`), nunca em produção.
 */
export type StorageMode = 'private' | 'public' | 'local' | 'none';

export function storageMode(): StorageMode {
  if (process.env.BLOB_PRIVATE_READ_WRITE_TOKEN) return 'private';
  if (process.env.BLOB_READ_WRITE_TOKEN) return 'public';
  return localAllowed() ? 'local' : 'none';
}

/** Disco local: só em desenvolvimento (ou `MEDIA_LOCAL=1` para testar com `next start`; nunca na Vercel). */
function localAllowed(): boolean {
  return (process.env.NODE_ENV !== 'production' || process.env.MEDIA_LOCAL === '1') && !process.env.VERCEL;
}

export function storageToken(): string | undefined {
  return process.env.BLOB_PRIVATE_READ_WRITE_TOKEN || process.env.BLOB_READ_WRITE_TOKEN || undefined;
}

const LOCAL_DIR = path.join(process.cwd(), '.data', 'media');

/** Desenvolvimento: guarda no disco com sufixo aleatório e devolve `local:<caminho>`. */
export async function saveLocal(pathname: string, body: Buffer): Promise<string> {
  if (storageMode() !== 'local') throw new Error('local storage disabled');
  const ext = path.extname(pathname);
  const key = `${pathname.slice(0, pathname.length - ext.length)}-${randomBytes(8).toString('hex')}${ext}`;
  const file = path.join(LOCAL_DIR, key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, body);
  return `local:${key}`;
}

/** Conteúdo do ficheiro (stream), só no servidor. */
export async function readPrivate(m: Pick<MediaFile, 'url' | 'contentType'>): Promise<ReadableStream<Uint8Array> | null> {
  if (m.url.startsWith('local:')) {
    if (!localAllowed()) return null;
    const key = m.url.slice(6);
    if (key.includes('..')) return null;
    const buf = await readFile(path.join(LOCAL_DIR, key)).catch(() => null);
    return buf ? new Blob([new Uint8Array(buf)]).stream() : null;
  }
  const access = process.env.BLOB_PRIVATE_READ_WRITE_TOKEN && m.url.includes('.private.') ? 'private' : 'public';
  const token = access === 'private' ? process.env.BLOB_PRIVATE_READ_WRITE_TOKEN : process.env.BLOB_READ_WRITE_TOKEN;
  const res = await get(m.url, { access, token }).catch(() => null);
  return res && res.statusCode === 200 ? res.stream : null;
}

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error('AUTH_SECRET em falta');
  return s;
}

/** Link assinado que expira (validade na configuração). */
export async function mediaUrl(id: string): Promise<string> {
  const cfg = await getConfig();
  return signMediaUrl(secret(), id, cfg.coach.mediaLinkTtlSec);
}

export const mediaSecret = secret;

/**
 * Quem pode abrir um ficheiro privado: o dono; o admin (documento do coach); a outra parte do vínculo
 * (fotos do chat e anexos dos chamados) — verificado de novo em cada pedido.
 */
export async function canAccessMedia(viewer: { id: string; email?: string | null }, m: Pick<MediaFile, 'id' | 'ownerId' | 'kind'>): Promise<boolean> {
  if (m.ownerId === viewer.id) return true;
  if (m.kind === 'COACH_DOC') return isAdminEmail(viewer.email);
  return mediaSharedWith(viewer.id, m);
}

/** Anexos partilhados: a foto do chat abre para quem pode ler a conversa (também o arquivo, depois do fim). */
async function mediaSharedWith(viewerId: string, m: Pick<MediaFile, 'id' | 'ownerId' | 'kind'>): Promise<boolean> {
  if (m.kind === 'CHAT') {
    const msg = await db.coachMessage.findFirst({ where: { mediaId: m.id, hiddenAt: null }, select: { link: { select: { coachId: true, studentId: true, status: true, consentAt: true } } } });
    return !!msg && canReadChatArchive(viewerId, msg.link);
  }
  if (m.kind === 'TICKET') {
    // Anexo da pergunta ou de uma resposta: o aluno do chamado, ou o coach com vínculo ativo.
    const linkSel = { select: { coachId: true, studentId: true, status: true, consentAt: true } } as const;
    const t =
      (await db.coachTicket.findFirst({ where: { mediaId: m.id }, select: { studentId: true, link: linkSel } })) ??
      (await db.coachTicketReply.findFirst({ where: { mediaId: m.id }, select: { ticket: { select: { studentId: true, link: linkSel } } } }))?.ticket;
    return !!t && (t.studentId === viewerId || canCoachRead(viewerId, t.studentId, t.link));
  }
  if (m.kind === 'PROGRESS') {
    // Foto de acompanhamento: o coach com vínculo ativo e o consentimento de saúde do aluno (como o peso).
    // Também as fotos do antes da anamnese (de frente e de lado).
    const entry =
      (await db.bodyWeightEntry.findFirst({ where: { photoId: m.id, userId: m.ownerId }, select: { user: { select: { wellbeingConsentAt: true } } } })) ??
      (await db.coachAnamnesis.findFirst({ where: { userId: m.ownerId, OR: [{ beforeFrontId: m.id }, { beforeSideId: m.id }] }, select: { user: { select: { wellbeingConsentAt: true } } } }));
    if (!entry) return false;
    const link = await db.coachLink.findFirst({ where: { coachId: viewerId, studentId: m.ownerId, status: 'ACTIVE' }, select: { coachId: true, studentId: true, status: true, consentAt: true } });
    return canCoachSeeWeight(viewerId, m.ownerId, link, !!entry.user.wellbeingConsentAt);
  }
  return false;
}

/** Apaga o ficheiro do armazenamento (Blob ou disco) e a linha. Erros do armazenamento não impedem apagar a linha. */
export async function deletePrivate(m: Pick<MediaFile, 'id' | 'url'>): Promise<void> {
  if (m.url.startsWith('local:')) {
    const key = m.url.slice(6);
    if (!key.includes('..')) await unlink(path.join(LOCAL_DIR, key)).catch(() => undefined);
  } else {
    const token = m.url.includes('.private.') ? process.env.BLOB_PRIVATE_READ_WRITE_TOKEN : process.env.BLOB_READ_WRITE_TOKEN;
    await del(m.url, { token }).catch(() => undefined);
  }
  await db.mediaFile.deleteMany({ where: { id: m.id } });
}

