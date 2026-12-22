'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import Link from '@/components/ui/Link';
import { MagicIcon } from '@/components/ui/MagicIcon';
import { Button } from '@/components/ui/Button';
import { dismissComment, replyToComment } from '@/actions/coach-reports';

/**
 * Pop-up do comentário novo do coach num treino (R34): diz que treino foi comentado, mostra o comentário e deixa
 * responder. A resposta vai para o chat com o coach, com o comentário citado (como quem o partilha na conversa).
 */
export function CoachCommentSheet({ id, text, coachName, workout, dateLabel, sessionId, linkId, more }: { id: string; text: string; coachName: string; workout: string | null; dateLabel: string; sessionId: string; linkId: string; more: number }) {
  const t = useTranslations('coach.commentSheet');
  const te = useTranslations();
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [reply, setReply] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  // Fechar marca o comentário como visto; se houver mais, o seguinte abre a seguir.
  const close = () =>
    start(async () => {
      if (!sent) await dismissComment(id);
      ref.current?.close();
      router.refresh();
    });
  const send = () =>
    start(async () => {
      const res = await replyToComment(id, reply);
      if (!res.ok) return setError(te(res.error));
      setError(null);
      setSent(true);
    });

  return (
    <dialog
      ref={ref}
      className="mg-body-sheet"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-labelledby="coach-comment-title"
    >
      <div className="mg-comment-sheet">
        <MagicIcon name="chat" size="lg" decorative />
        <p className="mg-comment-sheet__eyebrow">{t('eyebrow', { name: coachName })}</p>
        <h2 id="coach-comment-title" className="mg-body-welcome__title">
          {workout ?? t('freeWorkout')}
        </h2>
        <p className="mg-comment-sheet__date">{dateLabel}</p>
        <blockquote className="mg-comment-sheet__quote">{text}</blockquote>
        {sent ? (
          <>
            <p className="mg-comment-sheet__status" role="status">
              {t('sent', { name: coachName })}
            </p>
            <div className="mg-body-sheet__actions">
              <Link href={`/chat/${linkId}`} className="mg-btn mg-btn--body mg-btn--block" onClick={() => ref.current?.close()}>
                {t('openChat')}
              </Link>
              <Button variant="ghost" block onClick={close} loading={pending}>
                {more > 0 ? t('next', { n: more }) : t('close')}
              </Button>
            </div>
          </>
        ) : (
          <>
            <textarea
              className="mg-input mg-notes__input"
              rows={3}
              maxLength={2000}
              value={reply}
              placeholder={t('placeholder', { name: coachName })}
              onChange={(e) => setReply(e.target.value)}
              aria-label={t('replyLabel')}
            />
            {error && (
              <p className="mg-form__status mg-form__status--error" role="alert">
                {error}
              </p>
            )}
            <div className="mg-body-sheet__actions">
              <Button className="mg-btn--body" block disabled={!reply.trim()} loading={pending} onClick={send}>
                {t('send')}
              </Button>
              <Link href={`/sessions/${sessionId}`} className="mg-btn mg-btn--ghost mg-btn--block" onClick={() => ref.current?.close()}>
                {t('viewWorkout')}
              </Link>
              <Button variant="ghost" block onClick={close} disabled={pending}>
                {more > 0 ? t('next', { n: more }) : t('close')}
              </Button>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
