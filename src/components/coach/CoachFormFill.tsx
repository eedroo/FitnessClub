'use client';

import { useState, useTransition } from 'react';
import { goBack } from '@/lib/go-back';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { answerCoachForm } from '@/actions/coach-forms';
import { SCALE, type Answer, type FormQuestion } from '@/lib/coach/forms';
import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/TextInput';

/** O aluno responde a um formulário do coach; as perguntas com erro ficam marcadas. */
export function CoachFormFill({ responseId, questions }: { responseId: string; questions: FormQuestion[] }) {
  const t = useTranslations('coach.forms');
  const te = useTranslations();
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [errors, setErrors] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (id: string, v: Answer) => {
    setAnswers((a) => ({ ...a, [id]: v }));
    setErrors((e) => e.filter((x) => x !== id));
  };
  const send = () =>
    start(async () => {
      const res = await answerCoachForm(responseId, answers);
      if (!res.ok) return setError(te(res.error));
      if (res.data.errors?.length) {
        setErrors(res.data.errors);
        return setError(t('fixErrors'));
      }
      setError(null);
      goBack(router);
    });
  return (
    <div className="mg-form-fill">
      {questions.map((q, i) => {
        const v = answers[q.id];
        const bad = errors.includes(q.id);
        const name = `q-${q.id}`;
        return (
          <fieldset key={q.id} className={bad ? 'mg-form-fill__q mg-form-fill__q--error' : 'mg-form-fill__q'}>
            <legend className="mg-form-fill__label">
              {i + 1}. {q.label}
              {q.required && <span className="mg-form-fill__req"> *</span>}
            </legend>
            {q.help && <p className="mg-coach-hint">{q.help}</p>}
            {q.type === 'text' && <TextInput value={(v as string) ?? ''} maxLength={200} onChange={(e) => set(q.id, e.target.value)} aria-label={q.label} />}
            {q.type === 'long' && <textarea className="mg-input mg-notes__input" rows={3} maxLength={2000} value={(v as string) ?? ''} onChange={(e) => set(q.id, e.target.value)} aria-label={q.label} />}
            {q.type === 'number' && <TextInput inputMode="decimal" value={v == null ? '' : String(v)} onChange={(e) => set(q.id, e.target.value.replace(/[^\d.,-]/g, '').slice(0, 12))} aria-label={q.label} />}
            {(q.type === 'yesno' || q.type === 'single' || q.type === 'scale') && (
              <div className="mg-form-fill__choices" role="radiogroup" aria-label={q.label}>
                {(q.type === 'yesno'
                  ? [
                      { value: true as Answer, label: t('yes') },
                      { value: false as Answer, label: t('no') },
                    ]
                  : q.type === 'scale'
                    ? Array.from({ length: SCALE.max - SCALE.min + 1 }, (_, k) => ({ value: (SCALE.min + k) as Answer, label: String(SCALE.min + k) }))
                    : (q.options ?? []).map((o) => ({ value: o as Answer, label: o }))
                ).map((c) => (
                  <label key={String(c.value)} className={v === c.value ? 'mg-form-fill__choice mg-form-fill__choice--on' : 'mg-form-fill__choice'}>
                    <input type="radio" name={name} checked={v === c.value} onChange={() => set(q.id, c.value)} />
                    {c.label}
                  </label>
                ))}
              </div>
            )}
            {q.type === 'scale' && <p className="mg-coach-hint">{t('scaleFill')}</p>}
            {q.type === 'multi' && (
              <div className="mg-form-fill__choices">
                {(q.options ?? []).map((o) => {
                  const list = (v as string[] | null) ?? [];
                  const on = list.includes(o);
                  return (
                    <label key={o} className={on ? 'mg-form-fill__choice mg-form-fill__choice--on' : 'mg-form-fill__choice'}>
                      <input type="checkbox" checked={on} onChange={() => set(q.id, on ? list.filter((x) => x !== o) : [...list, o])} />
                      {o}
                    </label>
                  );
                })}
              </div>
            )}
            {bad && <p className="mg-form__status mg-form__status--error">{t('invalidAnswer')}</p>}
          </fieldset>
        );
      })}
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
      <Button className="mg-btn--body" loading={pending} onClick={send}>
        {t('submit')}
      </Button>
    </div>
  );
}
