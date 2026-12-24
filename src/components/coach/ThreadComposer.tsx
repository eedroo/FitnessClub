'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ArrowUp, Dumbbell, Sparkles } from 'lucide-react';
import { commentSession } from '@/actions/coach';
import { replyInThread } from '@/actions/coach-reports';
import { draftSessionComment } from '@/actions/coach-ai';

/**
 * R55 — Campo fixo da conversa do treino. Aluno: responde ao último comentário (vai também para o chat). Coach: cada
 * envio é um comentário; pode ligar um exercício da sessão e pedir um rascunho à IA (só vai se ele enviar).
 */
export function ThreadComposer({
  role,
  sessionId,
  otherName,
  exercises = [],
  ai = false,
}: {
  role: 'student' | 'coach';
  sessionId: string;
  otherName: string;
  exercises?: { id: string; name: string }[];
  ai?: boolean;
}) {
  const t = useTranslations('coach.thread');
  const te = useTranslations();
  const router = useRouter();
  const [text, setText] = useState('');
  const [exerciseId, setExerciseId] = useState('');
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [drafting, startDraft] = useTransition();
  const max = role === 'coach' ? 1000 : 2000;

  const send = () =>
    start(async () => {
      const res = role === 'coach' ? await commentSession(sessionId, text, exerciseId || null) : await replyInThread(sessionId, text);
      if (!res.ok) return setError(te(res.error ?? 'common.errors.generic'));
      setText('');
      setExerciseId('');
      setPicking(false);
      setError(null);
      router.refresh();
    });

  return (
    <div className="mg-thread-composer">
      {role === 'coach' && (
        <div className="mg-thread-composer__tools">
          {picking || exerciseId ? (
            <select className="mg-input mg-thread-composer__select" value={exerciseId} aria-label={t('exercise')} onChange={(e) => setExerciseId(e.target.value)} autoFocus={picking && !exerciseId}>
              <option value="">{t('noExercise')}</option>
              {exercises.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          ) : (
            exercises.length > 0 && (
              <button type="button" className="mg-thread-composer__chip" onClick={() => setPicking(true)}>
                <Dumbbell size={18} aria-hidden="true" /> {t('exercise')}
              </button>
            )
          )}
          {ai && (
            <button
              type="button"
              className="mg-thread-composer__chip"
              disabled={drafting}
              aria-busy={drafting}
              onClick={() =>
                startDraft(async () => {
                  const res = await draftSessionComment(sessionId);
                  if (!res.ok) return setError(te(res.error));
                  setText(res.text);
                  setError(null);
                })
              }
            >
              <Sparkles size={18} aria-hidden="true" className={drafting ? 'mg-ai-draft__spin' : undefined} /> {drafting ? t('aiDrafting') : t('ai')}
            </button>
          )}
        </div>
      )}
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
      <div className="mg-thread-composer__row">
        <textarea
          className="mg-thread-composer__input"
          rows={text.length > 120 ? 4 : 1}
          maxLength={max}
          value={text}
          aria-label={role === 'coach' ? t('coachPlaceholder') : t('studentPlaceholder', { name: otherName })}
          placeholder={role === 'coach' ? t('coachPlaceholder') : t('studentPlaceholder', { name: otherName })}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="button" className="mg-thread-composer__send" aria-label={t('send')} disabled={!text.trim() || pending} aria-busy={pending} onClick={send}>
          <ArrowUp size={22} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
