'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { CheckCircle2, Paperclip, Send } from 'lucide-react';
import { replyTicket, resolveTicket } from '@/actions/coach-tickets';
import { ticketMediaProblem } from '@/lib/coach/ticket-rules';
import { PRIVATE_TYPES } from '@/lib/media/private-path';
import { Button } from '@/components/ui/Button';
import { uploadTicketMedia, videoDuration, type PickedMedia } from './ticketMedia';

/** Responder (texto e/ou foto; o aluno também pode juntar vídeo) e marcar como resolvido. R64: campo fixo em baixo. */
export function TicketReply({
  ticketId,
  userId,
  resolved,
  photoOnly,
  limits,
}: {
  ticketId: string;
  userId: string;
  resolved: boolean;
  /** O coach responde com texto ou foto. */
  photoOnly: boolean;
  limits: { imageMaxBytes: number; videoMaxBytes: number; videoMaxSec: number };
}) {
  const t = useTranslations('coach.tickets');
  const te = useTranslations();
  const router = useRouter();
  const [text, setText] = useState('');
  const [media, setMedia] = useState<PickedMedia | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const types = photoOnly ? PRIVATE_TYPES.TICKET.filter((x) => x.startsWith('image/')) : PRIVATE_TYPES.TICKET;

  const pick = async (file: File | undefined) => {
    if (!file) return;
    const durationSec = file.type.startsWith('video/') ? await videoDuration(file) : null;
    const problem = ticketMediaProblem({ contentType: file.type, size: file.size, durationSec }, limits, types);
    if (problem) return setError(t(`errors.${problem}`, { sec: limits.videoMaxSec, mb: Math.round(limits.videoMaxBytes / 1_000_000) }));
    setError(null);
    setMedia({ file, durationSec });
  };

  const errArgs = { sec: limits.videoMaxSec, mb: Math.round(limits.videoMaxBytes / 1_000_000) };
  const reply = () =>
    start(async () => {
      try {
        const up = media ? await uploadTicketMedia(media, userId) : undefined;
        const res = await replyTicket(ticketId, { text: text || undefined, media: up });
        if (!res.ok) return setError(te(res.error, errArgs));
        setText('');
        setMedia(null);
        router.refresh();
      } catch {
        setError(t('errors.upload'));
      }
    });

  // R64: campo fixo em baixo, como no chat; «Marcar como resolvida» por cima do campo.
  return (
    <div className="mg-ticket-dock">
      {!resolved && (
        <Button
          variant="ghost"
          className="mg-ticket-dock__resolve"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await resolveTicket(ticketId);
              if (!res.ok) return setError(te(res.error, errArgs));
              router.refresh();
            })
          }
        >
          <CheckCircle2 size={18} aria-hidden="true" /> {t('resolve')}
        </Button>
      )}
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
      {media && <span className="mg-coach-hint">{media.file.type.startsWith('video/') ? t('videoPicked', { sec: Math.round(media.durationSec ?? 0) }) : t('photoPicked')}</span>}
      <input ref={fileRef} type="file" accept={types.join(',')} hidden onChange={(e) => void pick(e.target.files?.[0])} />
      <div className="mg-chat__composer">
        <Button variant="ghost" aria-label={media ? t('changeMedia') : photoOnly ? t('addPhoto') : t('addMedia', { sec: limits.videoMaxSec })} disabled={pending} onClick={() => fileRef.current?.click()}>
          <Paperclip size={18} aria-hidden="true" />
        </Button>
        <textarea className="mg-input mg-chat__input" rows={1} maxLength={1000} value={text} placeholder={t('replyPlaceholder')} aria-label={t('replyPlaceholder')} onChange={(e) => setText(e.target.value)} />
        <Button className="mg-btn--body" aria-label={t('reply')} loading={pending} disabled={!text.trim() && !media} onClick={reply}>
          <Send size={18} aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
