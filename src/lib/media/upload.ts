import { upload } from '@vercel/blob/client';
import type { MediaKind } from './blob';
import type { MediaKind as PrivateKind } from '@prisma/client';
import { privatePath } from './private-path';

/**
 * No browser: reduz a foto (lado maior 1600 px; avatares 512 px) para WebP e envia-a directamente para o Blob.
 * Fotos do iPhone (HEIC) chegam já como JPEG ao escolher na galeria; o canvas trata do resto. Menos bytes guardados
 * e, sobretudo, menos transferência do Blob a cada visualização (a parte que mais pesa na fatura).
 */
const QUALITY = 0.8;

async function shrink(file: Blob, max: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const webp = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/webp', QUALITY));
  // Safari antigo não gera WebP: JPEG.
  const out = webp && webp.type === 'image/webp' ? webp : await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', QUALITY));
  // Já pequena e bem comprimida: fica a original (não engordar com a recompressão).
  if (!out || (scale === 1 && out.size >= file.size && /^image\/(jpeg|webp)$/.test(file.type))) return file;
  return out;
}

export async function uploadPhoto(file: Blob, kind: MediaKind, userId: string): Promise<string> {
  const small = await shrink(file, kind === 'avatars' ? 512 : 1600);
  const ext = small.type === 'image/webp' ? 'webp' : small.type === 'image/png' ? 'png' : 'jpg';
  const res = await upload(`${kind}/${userId}/foto.${ext}`, small, { access: 'public', handleUploadUrl: '/api/blob/upload', contentType: small.type });
  return res.url;
}

/**
 * Ficheiro privado (documento do coach, foto do chat, foto/vídeo de chamado): vai para o store privado do Blob
 * (ou para o disco em desenvolvimento). Devolve o URL guardado — o servidor nunca o mostra a ninguém; quem vê
 * recebe links assinados que expiram.
 */
export async function uploadPrivate(file: Blob, kind: PrivateKind, userId: string, name: string): Promise<{ url: string; contentType: string; size: number }> {
  const isImage = file.type.startsWith('image/') && file.type !== 'image/heic' && kind !== 'COACH_DOC';
  const body = isImage ? await shrink(file, 1600) : file;
  const pathname = privatePath(kind, userId, name);
  const { mode } = (await (await fetch('/api/media/upload')).json()) as { mode: string };
  if (mode === 'local') {
    const form = new FormData();
    form.append('file', body);
    form.append('pathname', pathname);
    const res = await fetch('/api/media/upload', { method: 'POST', body: form });
    if (!res.ok) throw new Error('upload failed');
    return { url: ((await res.json()) as { url: string }).url, contentType: body.type, size: body.size };
  }
  if (mode !== 'private' && mode !== 'public') throw new Error('storage unavailable');
  const res = await upload(pathname, body, {
    access: mode,
    handleUploadUrl: '/api/media/upload',
    contentType: body.type,
    multipart: body.size > 8 * 1024 * 1024,
  });
  return { url: res.url, contentType: body.type, size: body.size };
}
