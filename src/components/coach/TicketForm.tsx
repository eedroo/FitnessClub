'use client';

import { finishFlow } from '@/lib/go-back';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Paperclip, WifiOff } from 'lucide-react';
import { createTicket } from '@/actions/coach-tickets';
import { ticketMediaProblem } from '@/lib/coach/ticket-rules';
import { PRIVATE_TYPES } from '@/lib/media/private-path';
import { Button } from '@/components/ui/Button';
import { uploadTicketMedia, videoDuration, type PickedMedia } from './ticketMedia';

const draftKey = (exerciseId: string) => `fc-ticket-draft-${exerciseId}`;

/**
 * «Dúvida para o coach»: texto + foto ou vídeo (até 30 s e o tamanho da config). Sem rede, avisa e guarda o
 * texto como rascunho neste dispositivo (o anexo tem de ser escolhido de novo).
 */
export function TicketForm({
  userId,
  exerciseId,
  sessionId,
  limits,
}: {
  userId: string;
  exerciseId: string;
  sessionId?: string;
  limits: { imageMaxBytes: number; videoMaxBytes: number; videoMaxSec: number };
}) {
  const t = useTranslations('coach.tickets');
  const te = useTranslations();
  const router = useRouter();
  const [text, setText] = useState('');
  const [media, setMedia] = useState<PickedMedia | null>(null);
  const [online, setOnline] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(draftKey(exerciseId));
      if (saved) setText(saved);
    } catch {
      /* sem armazenamento: segue sem rascunho */
    }
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, [exerciseId]);

  const saveDraft = (v: string) => {
    setText(v);
    try {
      if (v.trim()) localStorage.setItem(draftKey(exerciseId), v);
      else localStorage.removeItem(draftKey(exerciseId));
    } catch {
      /* ignora */
    }
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    const durationSec = file.type.startsWith('video/') ? await videoDuration(file) : null;
    const problem = ticketMediaProblem({ contentType: file.type, size: file.size, durationSec }, limits, PRIVATE_TYPES.TICKET);
    if (problem) {
      setMedia(null);
      setError(t(`errors.${problem}`, { sec: limits.videoMaxSec, mb: Math.round((file.type.startsWith('video/') ? limits.videoMaxBytes : limits.imageMaxBytes) / 1_000_000) }));
      if (fileRef.current) fileRef.current.value = '';
      return;
    }
    setError(null);
    setMedia({ file, durationSec });
  };

  const submit = () =>
    start(async () => {
      if (!navigator.onLine) return setOnline(false);
      try {
        const up = media ? await uploadTicketMedia(media, userId) : undefined;
        const res = await createTicket({ exerciseId, sessionId, text, media: up });
        if (!res.ok) return setError(te(res.error, { sec: limits.videoMaxSec, mb: Math.round(limits.videoMaxBytes / 1_000_000) }));
        try {
          localStorage.removeItem(draftKey(exerciseId));
        } catch {
          /* ignora */
        }
        finishFlow(router, `/tickets/${res.data.id}`);
      } catch {
        setError(t('errors.upload'));
      }
    });

  return (
    <div className="mg-ticket-form">
      {!online && (
        <p className="mg-ticket-form__offline" role="status">
          <WifiOff size={16} aria-hidden="true" /> {t('offline')}
        </p>
      )}
      <textarea className="mg-input mg-notes__input" rows={5} maxLength={1000} value={text} placeholder={t('placeholder')} onChange={(e) => saveDraft(e.target.value)} />
      <input ref={fileRef} type="file" accept={PRIVATE_TYPES.TICKET.join(',')} hidden onChange={(e) => void pick(e.target.files?.[0])} />
      <div className="mg-ticket-form__row">
        <Button variant="ghost" onClick={() => fileRef.current?.click()}>
          <Paperclip size={16} aria-hidden="true" /> {media ? t('changeMedia') : t('addMedia', { sec: limits.videoMaxSec })}
        </Button>
        {media && <span className="mg-coach-hint">{media.file.type.startsWith('video/') ? t('videoPicked', { sec: Math.round(media.durationSec ?? 0) }) : t('photoPicked')}</span>}
      </div>
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
      <Button className="mg-btn--body" loading={pending} disabled={!text.trim() || !online} onClick={submit}>
        {t('send')}
      </Button>
    </div>
  );
}
