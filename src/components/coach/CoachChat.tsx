'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowDown, Copy, Flag, ImagePlus, ImageIcon, Send, X } from 'lucide-react';
import Link from '@/components/ui/Link';
import { fetchChatMessages, reportChatMessage, sendChatMessage } from '@/actions/coach-chat';
import { uploadPrivate } from '@/lib/media/upload';
import type { ChatMessageView } from '@/lib/coach/chat';
import { dayStarts, receiptFor } from '@/lib/coach/inbox';
import { addDays, formatLongDate, formatWeekdayLong, todayInTz } from '@/lib/dates';
import { useKeyboardInset } from '@/lib/use-keyboard-inset';
import type { AppLocale } from '@/i18n/locales';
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
  tz,
}: {
  linkId: string;
  userId: string;
  initial: ChatMessageView[];
  canWrite: boolean;
  pollSec: number;
  otherName: string;
  /** Fuso de quem vê (separadores de dia). */
  tz: string;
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

  // R65: abre nas últimas mensagens; se a pessoa estiver a ler as antigas, não a puxa para baixo: mostra «Mensagens novas».
  const [away, setAway] = useState(false);
  const [fresh, setFresh] = useState(false);
  const awayRef = useRef(false);
  const seen = useRef(initial.length);
  const toEnd = useCallback((smooth = false) => {
    // Até ao fundo da página: a última mensagem fica por cima do campo fixo e da barra de baixo.
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    setFresh(false);
  }, []);
  useEffect(() => {
    const onScroll = () => {
      const gap = document.documentElement.scrollHeight - (window.scrollY + window.innerHeight);
      awayRef.current = gap > 240;
      setAway(awayRef.current);
      if (!awayRef.current) setFresh(false);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    const added = messages.slice(seen.current);
    seen.current = messages.length;
    if (!added.length && messages.length) return;
    if (!awayRef.current || added.some((m) => m.mine)) toEnd();
    else setFresh(true);
  }, [messages, toEnd]);
  useEffect(() => toEnd(), [toEnd]);
  // Uma foto que acaba de carregar aumenta a conversa: se a pessoa estava no fim, continua no fim.
  const keepEnd = () => {
    if (!awayRef.current) toEnd();
  };
  useKeyboardInset(useCallback(() => !awayRef.current && toEnd(), [toEnd]));

  const receipts = useMemo(() => receiptFor(messages), [messages]);
  const starts = useMemo(() => dayStarts(messages, tz), [messages, tz]);
  const today = todayInTz(tz);
  const dayLabel = (d: string) => {
    const day = d as typeof today;
    if (day === today) return t('today');
    if (day === addDays(today, -1)) return t('yesterday');
    return day >= addDays(today, -6) ? formatWeekdayLong(day, locale as AppLocale) : formatLongDate(day, locale as AppLocale);
  };

  // Tocar numa mensagem da outra pessoa abre Copiar / Ver foto / Denunciar.
  const sheet = useRef<HTMLDialogElement>(null);
  const [picked, setPicked] = useState<ChatMessageView | null>(null);
  const [copied, setCopied] = useState(false);
  const openMenu = (m: ChatMessageView) => {
    setPicked(m);
    setCopied(false);
    sheet.current?.showModal();
  };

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

  const bubble = (m: ChatMessageView) =>
    m.hidden ? (
      <span className="mg-chat__hidden">{t('hidden')}</span>
    ) : (
      <>
        {m.photoUrl &&
          (m.mine ? (
            <a href={m.photoUrl} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element -- link privado assinado, não passa pelo otimizador */}
              <img src={m.photoUrl} alt={t('photo')} className="mg-chat__photo" onLoad={keepEnd} />
            </a>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- link privado assinado, não passa pelo otimizador
            <img src={m.photoUrl} alt={t('photo')} className="mg-chat__photo" onLoad={keepEnd} />
          ))}
        {m.text && <p className="mg-chat__text">{m.text}</p>}
      </>
    );

  return (
    <div className="mg-chat">
      <ol className="mg-chat__list" aria-live="polite">
        {messages.length === 0 && <li className="mg-coach-hint">{t('empty', { name: otherName })}</li>}
        {messages.map((m, i) => {
          const day = starts.get(i);
          const receipt = receipts.get(m.id);
          return (
            <li key={m.id} className="mg-chat__item">
              {day && (
                <p className="mg-chat__day">
                  <span>{dayLabel(day)}</span>
                </p>
              )}
              <div className={m.mine ? 'mg-chat__msg mg-chat__msg--mine' : 'mg-chat__msg'}>
                {m.quote && (
                  <Link href={`/sessions/${m.quote.sessionId}/conversation`} className="mg-chat__quote">
                    <span className="mg-chat__quote-title">
                      {t('quoteTitle', { workout: m.quote.workout ?? t('freeWorkout'), date: new Date(`${m.quote.date}T12:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }) })}
                    </span>
                    <span className="mg-chat__quote-text">{m.quote.text}</span>
                  </Link>
                )}
                {!m.mine && !m.hidden ? (
                  <button type="button" className="mg-chat__tap" aria-haspopup="dialog" aria-label={t('messageMenu', { name: otherName })} onClick={() => openMenu(m)}>
                    {bubble(m)}
                  </button>
                ) : (
                  bubble(m)
                )}
                <span className="mg-chat__meta">
                  <time dateTime={m.createdAt}>{new Date(m.createdAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', timeZone: tz })}</time>
                  {receipt && <span className="mg-chat__receipt">{receipt === 'read' ? t('read') : t('sent')}</span>}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
      <div ref={endRef} />
      {fresh && away && (
        <button type="button" className="mg-chat__fresh" onClick={() => toEnd(true)}>
          <ArrowDown size={16} aria-hidden="true" /> {t('newMessages')}
        </button>
      )}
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
            aria-label={t('placeholder')}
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
      <dialog ref={sheet} className="mg-body-sheet" aria-label={t('messageMenu', { name: otherName })} onClose={() => setPicked(null)}>
        <div className="mg-sheet-head">
          <h2 className="mg-body-sheet__title">{t('messageMenuTitle', { name: otherName })}</h2>
          <button type="button" className="mg-sheet-head__close" aria-label={t('close')} onClick={() => sheet.current?.close()}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {picked && (
          <div className="mg-chat__menu">
            {picked.text && (
              <button
                type="button"
                className="mg-action-menu__item"
                onClick={() => {
                  void navigator.clipboard?.writeText(picked.text ?? '').then(() => setCopied(true));
                }}
              >
                <Copy size={18} aria-hidden="true" /> {copied ? t('copied') : t('copy')}
              </button>
            )}
            {picked.photoUrl && (
              <a href={picked.photoUrl} target="_blank" rel="noreferrer" className="mg-action-menu__item">
                <ImageIcon size={18} aria-hidden="true" /> {t('openPhoto')}
              </a>
            )}
            <button
              type="button"
              className="mg-action-menu__item mg-action-menu__item--danger"
              onClick={() => {
                if (!confirm(t('reportConfirm'))) return;
                const id = picked.id;
                sheet.current?.close();
                void reportChatMessage(id, 'other').then((r) => setError(r.ok ? null : te(r.error)));
              }}
            >
              <Flag size={18} aria-hidden="true" /> {t('report')}
            </button>
          </div>
        )}
      </dialog>
    </div>
  );
}
