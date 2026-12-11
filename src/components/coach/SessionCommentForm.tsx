'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { commentSession } from '@/actions/coach';
import { Button } from '@/components/ui/Button';

/** O coach comenta um treino do aluno (o aluno recebe um aviso). */
export function SessionCommentForm({ sessionId }: { sessionId: string }) {
  const t = useTranslations('coach.comments');
  const te = useTranslations();
  const router = useRouter();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="mg-coach-notes">
      <textarea className="mg-input mg-notes__input" rows={3} maxLength={1000} value={text} placeholder={t('placeholder')} onChange={(e) => setText(e.target.value)} />
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
      <Button
        className="mg-btn--body"
        loading={pending}
        disabled={!text.trim()}
        onClick={() =>
          start(async () => {
            const res = await commentSession(sessionId, text);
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
