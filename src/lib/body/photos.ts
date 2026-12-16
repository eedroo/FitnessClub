import 'server-only';
import { db } from '@/lib/db';
import { fromDbDate, type DateISO } from '@/lib/dates';
import { mediaUrl } from '@/lib/media/private-server';

/** Um registo de peso com foto de acompanhamento (o link é assinado e expira; a rota volta a verificar quem vê). */
export interface ProgressPhoto {
  date: DateISO;
  grams: number;
  url: string;
}

/** Registos de peso com foto, do mais antigo ao mais recente. Quem chama já verificou a permissão. */
export async function progressPhotos(userId: string): Promise<ProgressPhoto[]> {
  const rows = await db.bodyWeightEntry.findMany({
    where: { userId, photoId: { not: null } },
    orderBy: { date: 'asc' },
    take: 200,
    select: { date: true, grams: true, photoId: true },
  });
  return Promise.all(rows.map(async (r) => ({ date: fromDbDate(r.date), grams: r.grams, url: await mediaUrl(r.photoId!) })));
}
