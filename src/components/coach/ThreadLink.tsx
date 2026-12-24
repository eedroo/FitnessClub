import { getTranslations } from 'next-intl/server';
import { ChevronRight, MessageCircle } from 'lucide-react';
import Link from '@/components/ui/Link';
import { db } from '@/lib/db';
import { threadCount } from '@/lib/coach/session-thread-server';

/**
 * R55 — Bloco da conversa no resumo da sessão: abre a conversa do treino e diz quantas mensagens tem. Aluno: só com
 * comentários (mostra o último; ver o resumo marca-os como vistos, como antes). Coach: «Comentar» ou «Ver a conversa».
 */
export async function ThreadLink({ sessionId, viewer, markSeen = false }: { sessionId: string; viewer: 'student' | 'coach'; markSeen?: boolean }) {
  const [t, count] = await Promise.all([getTranslations('coach.thread'), threadCount(sessionId)]);
  if (viewer === 'student' && !count.total) return null;
  const last = count.total ? await db.coachComment.findFirst({ where: { sessionId }, orderBy: { createdAt: 'desc' }, select: { text: true } }) : null;
  if (markSeen && count.unseen) await db.coachComment.updateMany({ where: { sessionId, seenAt: null }, data: { seenAt: new Date() } });
  return (
    <Link href={`/sessions/${sessionId}/conversation`} className="mg-thread-link">
      <span className="mg-thread-link__icon" aria-hidden="true">
        <MessageCircle size={20} />
      </span>
      <span className="mg-thread-link__body">
        <span className="mg-thread-link__title">{count.total ? t('linkTitle', { n: count.total }) : t('comment')}</span>
        <span className="mg-thread-link__hint">{last ? last.text : t('commentHint')}</span>
      </span>
      <ChevronRight size={20} aria-hidden="true" className="mg-thread-link__chevron" />
    </Link>
  );
}
