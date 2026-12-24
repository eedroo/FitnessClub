'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import Link from '@/components/ui/Link';
import { ArrowUp, Dumbbell, X } from 'lucide-react';
import { Avatar } from '@/components/social/Avatar';
import { Button } from '@/components/ui/Button';
import { dismissComment, replyToComment } from '@/actions/coach-reports';

/**
 * Pop-up do comentário novo do coach num treino (R34; folha a meia altura desde R55): diz que treino foi comentado,
 * mostra o comentário e deixa responder. A resposta vai para o chat com o coach, com o comentário citado (como quem o partilha na conversa).
 */
export function CoachCommentSheet({ id, text, coachName, workout, dateLabel, sessionId, linkId, more, exercise = null }: { id: string; text: string; coachName: string; workout: string | null; dateLabel: string; sessionId: string; linkId: string; more: number; exercise?: string | null }) {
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

  // R55: folha a meia altura — comentário, resposta ali mesmo e «Ver o treino e a conversa».
  return (
    <dialog
      ref={ref}
      className="mg-body-sheet mg-comment-sheet--half"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-labelledby="coach-comment-title"
    >
      <div className="mg-comment-sheet mg-comment-sheet--left">
        <div className="mg-comment-sheet__head">
          <Avatar name={coachName} size={40} />
          <div className="mg-comment-sheet__who">
            <h2 id="coach-comment-title" className="mg-comment-sheet__title">
              {t('eyebrow', { name: coachName })}
            </h2>
            <p className="mg-comment-sheet__date">
              {workout ?? t('freeWorkout')}, {dateLabel}
            </p>
          </div>
          <button type="button" className="mg-comment-sheet__close" aria-label={more > 0 ? t('next', { n: more }) : t('close')} onClick={close} disabled={pending}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {exercise && (
          <p className="mg-thread__exercise">
            <Dumbbell size={14} aria-hidden="true" /> {exercise}
          </p>
        )}
        <p className="mg-comment-sheet__text">{text}</p>
        {sent ? (
          <p className="mg-comment-sheet__status" role="status">
            {t('sent', { name: coachName })}
          </p>
        ) : (
          <div className="mg-thread-composer__row">
            <textarea
              className="mg-thread-composer__input"
              rows={reply.length > 80 ? 3 : 2}
              maxLength={2000}
              value={reply}
              placeholder={t('placeholder', { name: coachName })}
              onChange={(e) => setReply(e.target.value)}
              aria-label={t('replyLabel')}
            />
            <button type="button" className="mg-thread-composer__send" aria-label={t('send')} disabled={!reply.trim() || pending} aria-busy={pending} onClick={send}>
              <ArrowUp size={22} aria-hidden="true" />
            </button>
          </div>
        )}
        {error && (
          <p className="mg-form__status mg-form__status--error" role="alert">
            {error}
          </p>
        )}
        <Link href={`/sessions/${sessionId}/conversation`} className="mg-btn mg-btn--ghost mg-btn--block" onClick={() => ref.current?.close()}>
          {t('viewThread')}
        </Link>
        {sent && more > 0 && (
          <Button variant="ghost" block onClick={close} loading={pending}>
            {t('next', { n: more })}
          </Button>
        )}
      </div>
    </dialog>
  );
}
