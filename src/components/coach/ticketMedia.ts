'use client';

import { uploadPrivate } from '@/lib/media/upload';

/** Duração de um vídeo escolhido (lida no browser, antes de enviar). */
export function videoDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    const url = URL.createObjectURL(file);
    v.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(v.duration) ? v.duration : null);
    };
    v.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    v.src = url;
  });
}

export interface PickedMedia {
  file: File;
  durationSec: number | null;
}

/** Envia o anexo para o armazenamento privado e devolve o que a action regista. */
export async function uploadTicketMedia(m: PickedMedia, userId: string) {
  const up = await uploadPrivate(m.file, 'TICKET', userId, m.file.name || (m.file.type.startsWith('video/') ? 'video.mp4' : 'foto.jpg'));
  return { ...up, durationSec: m.durationSec };
}
