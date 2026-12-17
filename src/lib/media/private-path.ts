import type { MediaKind } from '@prisma/client';

/** Tipos e caminhos dos ficheiros privados (puro, também usado no browser). */
export const PRIVATE_TYPES: Record<MediaKind, string[]> = {
  COACH_DOC: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic'],
  CHAT: ['image/jpeg', 'image/png', 'image/webp'],
  TICKET: ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime', 'video/webm'],
  PROGRESS: ['image/jpeg', 'image/png', 'image/webp'],
};

const FOLDER: Record<MediaKind, string> = { COACH_DOC: 'docs', CHAT: 'chat', TICKET: 'tickets', PROGRESS: 'progress' };

/** Caminho no Blob: `coach/<pasta>/<pessoa>/<nome>` (o Blob junta um sufixo aleatório). */
export function privatePath(kind: MediaKind, userId: string, name: string): string {
  const clean = name.replace(/[^\w.-]+/g, '-').slice(-80) || 'ficheiro';
  return `coach/${FOLDER[kind]}/${userId}/${clean}`;
}

/** O caminho é desta pessoa e deste tipo? */
export function privatePathKind(pathname: string, userId: string): MediaKind | null {
  const m = /^coach\/(docs|chat|tickets|progress)\/([^/]+)\/[\w.-]{1,160}$/.exec(pathname);
  if (!m || m[2] !== userId) return null;
  return (Object.keys(FOLDER) as MediaKind[]).find((k) => FOLDER[k] === m[1]) ?? null;
}

/** URL guardado (Blob ou `local:`) que pertence à pessoa e ao tipo. */
export function ownPrivateUrl(url: string, userId: string, kind: MediaKind): boolean {
  if (url.startsWith('local:')) return privatePathKind(url.slice(6), userId) === kind;
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || !u.hostname.endsWith('.blob.vercel-storage.com')) return false;
    return privatePathKind(decodeURIComponent(u.pathname.slice(1)), userId) === kind;
  } catch {
    return false;
  }
}

