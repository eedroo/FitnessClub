import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { verifyMediaSig } from '@/lib/media/private';
import { canAccessMedia, mediaSecret, readPrivate } from '@/lib/media/private-server';

export const dynamic = 'force-dynamic';

/** Serve um ficheiro privado: link assinado e dentro do prazo + sessão + permissão (de novo, a cada pedido). */
export async function GET(request: Request, { params }: { params: { id: string } }) {
  const url = new URL(request.url);
  const id = params.id.slice(0, 40);
  if (!verifyMediaSig(mediaSecret(), id, url.searchParams.get('e'), url.searchParams.get('s'))) return new NextResponse(null, { status: 403 });
  const session = await auth();
  if (!session?.user?.id) return new NextResponse(null, { status: 401 });
  const m = await db.mediaFile.findUnique({ where: { id } });
  if (!m || !(await canAccessMedia({ id: session.user.id, email: session.user.email }, m))) return new NextResponse(null, { status: 404 });
  const stream = await readPrivate(m);
  if (!stream) return new NextResponse(null, { status: 404 });
  const exp = Number(url.searchParams.get('e')) * 1000;
  const maxAge = Math.max(0, Math.floor((exp - Date.now()) / 1000));
  return new NextResponse(stream, {
    headers: {
      'Content-Type': m.contentType,
      'Content-Disposition': `inline; filename="${(m.name ?? 'ficheiro').replace(/[^\w.-]/g, '_')}"`,
      'Cache-Control': `private, max-age=${maxAge}`,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
