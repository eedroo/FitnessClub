import { NextResponse } from 'next/server';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import type { MediaKind } from '@prisma/client';
import { auth } from '@/auth';
import { getConfig } from '@/lib/config/server';
import { PRIVATE_TYPES, privatePathKind } from '@/lib/media/private';
import { mayUploadPrivate } from '@/lib/coach/media';
import { saveLocal, storageMode, storageToken } from '@/lib/media/private-server';

export const dynamic = 'force-dynamic';

async function limitFor(kind: MediaKind, contentType?: string): Promise<number> {
  const c = (await getConfig()).coach;
  if (kind === 'COACH_DOC') return c.documentMaxBytes;
  return contentType?.startsWith('video/') || kind === 'TICKET' ? Math.max(c.videoMaxBytes, c.imageMaxBytes) : c.imageMaxBytes;
}

/** Como enviar: store privado, público (alternativa) ou disco local (desenvolvimento). */
export async function GET() {
  return NextResponse.json({ mode: storageMode() });
}

/**
 * Envio de ficheiros privados. Com o Blob: o ficheiro vai direto do telemóvel para o store (vídeos até 30 s não
 * passam pelo servidor), depois de verificar sessão, caminho (`coach/<tipo>/<eu>/…`), permissão, tipo e tamanho.
 * Em desenvolvimento sem Blob: recebe o ficheiro (FormData) e guarda no disco.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const mode = storageMode();
  if (mode === 'local' && request.headers.get('content-type')?.startsWith('multipart/form-data')) {
    const s = await auth();
    const uid = s?.user?.id;
    const form = await request.formData();
    const file = form.get('file');
    const pathname = String(form.get('pathname') ?? '');
    const kind = uid ? privatePathKind(pathname, uid) : null;
    if (!uid || !kind || !(file instanceof Blob) || !(await mayUploadPrivate(uid, kind))) return NextResponse.json({ error: 'unauthorized' }, { status: 403 });
    if (!PRIVATE_TYPES[kind].includes(file.type) || file.size > (await limitFor(kind, file.type))) return NextResponse.json({ error: 'bad file' }, { status: 400 });
    const url = await saveLocal(pathname, Buffer.from(await file.arrayBuffer()));
    return NextResponse.json({ url });
  }
  if (mode === 'none' || mode === 'local') return NextResponse.json({ error: 'storage unavailable' }, { status: 503 });
  const body = (await request.json()) as HandleUploadBody;
  try {
    const json = await handleUpload({
      body,
      request,
      token: storageToken(),
      onBeforeGenerateToken: async (pathname) => {
        const s = await auth();
        const uid = s?.user?.id;
        const kind = uid ? privatePathKind(pathname, uid) : null;
        if (!uid || !kind || !(await mayUploadPrivate(uid, kind))) throw new Error('unauthorized');
        return { allowedContentTypes: PRIVATE_TYPES[kind], maximumSizeInBytes: await limitFor(kind), addRandomSuffix: true, tokenPayload: uid };
      },
      onUploadCompleted: async () => {
        // O ficheiro só fica associado quando a action que o usa o regista (e verifica o caminho).
      },
    });
    return NextResponse.json(json);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'error' }, { status: 400 });
  }
}
