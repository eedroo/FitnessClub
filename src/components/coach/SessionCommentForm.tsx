'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { commentSession } from '@/actions/coach';
import { draftSessionComment } from '@/actions/coach-ai';
import { Button } from '@/components/ui/Button';

/**
 * O coach comenta um treino do aluno (o aluno recebe um aviso). Com `ai` (plano avançado), «Sugerir com IA» escreve um
 * rascunho na caixa; o coach revê e só envia quando carrega em «Comentar».
 */
export function SessionCommentForm({ sessionId, ai = false }: { sessionId: string; ai?: boolean }) {
  const t = useTranslations('coach.comments');
  const te = useTranslations();
  const router = useRouter();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [drafting, startDraft] = useTransition();
  return (
    <div className="mg-coach-notes">
      {ai && (
        <Button
          variant="subtle"
          loading={drafting}
          onClick={() =>
            startDraft(async () => {
              const res = await draftSessionComment(sessionId);
              if (!res.ok) return setError(te(res.error));
              setText(res.text);
              setError(null);
            })
          }
        >
          {t('aiDraft')}
        </Button>
      )}
      {ai && <p className="mg-coach-hint">{t('aiHint')}</p>}
      <textarea className="mg-input mg-notes__input" rows={text.length > 200 ? 10 : 3} maxLength={1000} value={text} placeholder={t('placeholder')} onChange={(e) => setText(e.target.value)} />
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
