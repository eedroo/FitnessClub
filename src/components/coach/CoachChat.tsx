'use client';

import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ImagePlus, Send } from 'lucide-react';
import { fetchChatMessages, reportChatMessage, sendChatMessage } from '@/actions/coach-chat';
import { uploadPrivate } from '@/lib/media/upload';
import type { ChatMessageView } from '@/lib/coach/chat';
import { Button } from '@/components/ui/Button';

/**
 * Chat 1:1 coach–aluno. Pede as mensagens novas de N em N segundos só enquanto o ecrã está aberto e visível
 * (sem ligação permanente nem polling em segundo plano). Depois do fim do vínculo fica só de leitura.
 */
export function CoachChat({
  linkId,
  userId,
  initial,
  canWrite: initialCanWrite,
  pollSec,
  otherName,
}: {
  linkId: string;
  userId: string;
  initial: ChatMessageView[];
  canWrite: boolean;
  pollSec: number;
  otherName: string;
}) {
  const t = useTranslations('coach.chat');
  const te = useTranslations();
  const locale = useLocale();
  const [messages, setMessages] = useState(initial);
  const [canWrite, setCanWrite] = useState(initialCanWrite);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const lastId = useRef(initial[initial.length - 1]?.id);

  const pull = useCallback(async () => {
    const res = await fetchChatMessages(linkId, lastId.current);
    if (!res.ok) return;
    setCanWrite(res.data.canWrite);
    const read = new Set(res.data.readIds);
    if (res.data.messages.length) lastId.current = res.data.messages[res.data.messages.length - 1]!.id;
    setMessages((cur) => [
      ...cur.map((c) => (c.mine && !c.read && read.has(c.id) ? { ...c, read: true } : c)),
      ...res.data.messages.filter((m) => !cur.some((c) => c.id === m.id)),
    ]);
  }, [linkId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') void pull();
    }, Math.max(5, pollSec) * 1000);
    const onShow = () => document.visibilityState === 'visible' && void pull();
    document.addEventListener('visibilitychange', onShow);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [pull, pollSec]);

  const send = (photo?: { url: string; contentType: string; size: number }) =>
    start(async () => {
      const res = await sendChatMessage(linkId, { text: photo ? undefined : text, photo });
      if (!res.ok) return setError(te(res.error));
      setError(null);
      if (!photo) setText('');
      await pull();
    });

  const onPhoto = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      send(await uploadPrivate(file, 'CHAT', userId, file.name || 'foto.jpg'));
    } catch {
      setError(t('errors.upload'));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="mg-chat">
      <ol className="mg-chat__list" aria-live="polite">
        {messages.length === 0 && <li className="mg-coach-hint">{t('empty', { name: otherName })}</li>}
        {messages.map((m) => (
          <li key={m.id} className={m.mine ? 'mg-chat__msg mg-chat__msg--mine' : 'mg-chat__msg'}>
            {m.hidden ? (
              <span className="mg-chat__hidden">{t('hidden')}</span>
            ) : (
              <>
                {m.photoUrl && (
                  <a href={m.photoUrl} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element -- link privado assinado, não passa pelo otimizador */}
                    <img src={m.photoUrl} alt={t('photo')} className="mg-chat__photo" loading="lazy" />
                  </a>
                )}
                {m.quote && (
                  <blockquote className="mg-chat__quote">
                    <span className="mg-chat__quote-title">
                      {t('quoteTitle', { workout: m.quote.workout ?? t('freeWorkout'), date: new Date(`${m.quote.date}T12:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }) })}
                    </span>
                    <span className="mg-chat__quote-text">{m.quote.text}</span>
                  </blockquote>
                )}
                {m.text && <p className="mg-chat__text">{m.text}</p>}
              </>
            )}
            <span className="mg-chat__meta">
              {new Date(m.createdAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
              {m.mine && ` · ${m.read ? t('read') : t('sent')}`}
              {!m.mine && !m.hidden && (
                <button
                  type="button"
                  className="mg-chat__report"
                  onClick={() => {
                    if (!confirm(t('reportConfirm'))) return;
                    void reportChatMessage(m.id, 'other').then((r) => setError(r.ok ? null : te(r.error)));
                  }}
                >
                  {t('report')}
                </button>
              )}
            </span>
          </li>
        ))}
      </ol>
      <div ref={endRef} />
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
      {canWrite ? (
        <div className="mg-chat__composer">
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => void onPhoto(e.target.files?.[0])} />
          <Button variant="ghost" aria-label={t('addPhoto')} loading={uploading} disabled={pending} onClick={() => fileRef.current?.click()}>
            <ImagePlus size={18} aria-hidden="true" />
          </Button>
          <textarea
            className="mg-input mg-chat__input"
            rows={1}
            maxLength={2000}
            value={text}
            placeholder={t('placeholder')}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && text.trim()) {
                e.preventDefault();
                send();
              }
            }}
          />
          <Button className="mg-btn--body" aria-label={t('send')} loading={pending} disabled={!text.trim()} onClick={() => send()}>
            <Send size={18} aria-hidden="true" />
          </Button>
        </div>
      ) : (
        <p className="mg-coach-hint mg-chat__archived">{t('archived')}</p>
      )}
    </div>
  );
}
