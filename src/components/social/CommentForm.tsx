'use client';

import { useEffect, useState, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { addComment, deleteComment } from '@/actions/social';
import { Button } from '@/components/ui/Button';
import { ReportDialog } from './ReportDialog';

const FORM_ID = 'comment-form';

/**
 * Leva a pessoa à caixa de comentário: desliza até ela, põe o cursor no texto e acende-a por um instante (para se
 * perceber onde escrever). Usado pelo ícone de comentário e ao chegar do Feed por esse ícone.
 */
export function focusCommentForm() {
  const form = document.getElementById(FORM_ID);
  if (!form) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  form.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  form.querySelector('textarea')?.focus({ preventScroll: true });
  form.classList.remove('mg-comment-form--flash');
  void form.offsetWidth; // reinicia a animação se já estava acesa
  form.classList.add('mg-comment-form--flash');
}

/** Ícone de comentário na página do post: vai à caixa de comentário. */
export function CommentJump({ label, children }: { label: string; children: ReactNode }) {
  return (
    <button type="button" className="mg-post__action" aria-label={label} onClick={focusCommentForm}>
      {children}
    </button>
  );
}

/** Escrever um comentário. Com `focus` (vindo do ícone de comentário no Feed), abre já na caixa, em destaque. */
export function CommentForm({ postId, focus = false }: { postId: string; focus?: boolean }) {
  const t = useTranslations('social.comments');
  const te = useTranslations();
  const router = useRouter();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  useEffect(() => {
    if (focus) focusCommentForm();
  }, [focus]);
  return (
    <div id={FORM_ID} className="mg-comment-form">
      <textarea className="mg-input mg-composer__text" rows={2} maxLength={500} placeholder={t('placeholder')} value={text} onChange={(e) => setText(e.target.value)} />
      {error && (
        <p className="mg-set-input__error" role="alert">
          {error}
        </p>
      )}
      <Button
        loading={pending}
        disabled={!text.trim()}
        onClick={() =>
          start(async () => {
            const res = await addComment(postId, text);
            if (!res.ok) return setError(te(res.error));
            setText('');
            setError(null);
            router.refresh();
          })
        }
      >
        {t('send')}
      </Button>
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
