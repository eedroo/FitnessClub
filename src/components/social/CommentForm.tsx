'use client';

import { useEffect, useState, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { addComment, deleteComment } from '@/actions/social';
import { ArrowUp } from 'lucide-react';
import { ReportDialog } from './ReportDialog';

const FORM_ID = 'comment-form';

/**
 * Leva a pessoa ao campo de comentário (fixo em baixo): põe o cursor no texto. Só por um toque (o balão), para o
 * teclado abrir quando a pessoa quer, nunca sozinho (R46).
 */
export function focusCommentForm() {
  document.getElementById(FORM_ID)?.querySelector('textarea')?.focus();
}

/** Ícone de comentário na página do post: vai ao campo de comentário. */
export function CommentJump({ label, children }: { label: string; children: ReactNode }) {
  return (
    <button type="button" className="mg-post__action" aria-label={label} onClick={focusCommentForm}>
      {children}
    </button>
  );
}

/**
 * Campo de comentário preso em baixo, no lugar da tab bar (R46): a minha foto, o texto (cresce até quatro linhas) e
 * enviar. Um só contorno de foco, no campo inteiro. Vindo do balão do Feed (`flash`), o campo acende um instante, mas
 * o teclado só abre quando se toca nele.
 */
export function CommentForm({ postId, flash = false, avatar }: { postId: string; flash?: boolean; avatar?: ReactNode }) {
  const t = useTranslations('social.comments');
  const te = useTranslations();
  const router = useRouter();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [lit, setLit] = useState(flash);
  useEffect(() => {
    if (!flash) return;
    const id = window.setTimeout(() => setLit(false), 2000);
    return () => window.clearTimeout(id);
  }, [flash]);
  const send = () =>
    start(async () => {
      const res = await addComment(postId, text);
      if (!res.ok) return setError(te(res.error));
      setText('');
      setError(null);
      router.refresh();
    });
  return (
    <div id={FORM_ID} className={lit ? 'mg-comment-bar mg-comment-bar--flash' : 'mg-comment-bar'}>
      {error && (
        <p className="mg-comment-bar__error" role="alert">
          {error}
        </p>
      )}
      <div className="mg-comment-bar__field">
        {avatar}
        <textarea
          className="mg-comment-bar__input"
          rows={1}
          maxLength={500}
          placeholder={t('placeholder')}
          aria-label={t('placeholder')}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            // Cresce com o texto, até quatro linhas (o CSS limita a altura).
            e.currentTarget.style.height = 'auto';
            e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
          }}
        />
        <button type="button" className="mg-comment-bar__send" aria-label={t('send')} disabled={!text.trim() || pending} onClick={send}>
          <ArrowUp size={20} strokeWidth={2.25} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/** Acções de um comentário: apagar (meu ou no meu post) ou denunciar. */
export function CommentActions({ commentId, canDelete }: { commentId: string; canDelete: boolean }) {
  const t = useTranslations('social.comments');
  const router = useRouter();
  const [reporting, setReporting] = useState(false);
  const [pending, start] = useTransition();
  if (reporting) return <ReportDialog target="COMMENT" targetId={commentId} onClose={() => setReporting(false)} />;
  return (
    <span className="mg-comment__actions">
      {canDelete ? (
        <button
          type="button"
          className="mg-comment__link"
          disabled={pending}
          onClick={() =>
            start(async () => {
              await deleteComment(commentId);
              router.refresh();
            })
          }
        >
          {t('delete')}
        </button>
      ) : (
        <button type="button" className="mg-comment__link" onClick={() => setReporting(true)}>
          {t('report')}
        </button>
      )}
    </span>
  );
}
