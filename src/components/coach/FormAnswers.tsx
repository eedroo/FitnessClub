import { getTranslations } from 'next-intl/server';
import type { Answer, FormQuestion } from '@/lib/coach/forms';

/** Respostas a um formulário do coach (o coach na ficha; o aluno depois de responder). */
export async function FormAnswers({ questions, answers }: { questions: FormQuestion[]; answers: Record<string, Answer> }) {
  const t = await getTranslations('coach.forms');
  const show = (v: Answer | undefined) =>
    v === null || v === undefined || (Array.isArray(v) && !v.length) ? t('noAnswer') : typeof v === 'boolean' ? (v ? t('yes') : t('no')) : Array.isArray(v) ? v.join(' · ') : String(v);
  return (
    <dl className="mg-form-answers">
      {questions.map((q, i) => (
        <div key={q.id} className="mg-form-answers__item">
          <dt className="mg-form-answers__q">
            {i + 1}. {q.label}
          </dt>
          <dd className={answers[q.id] == null ? 'mg-form-answers__a mg-form-answers__a--empty' : 'mg-form-answers__a'}>
            {show(answers[q.id])}
            {q.type === 'scale' && typeof answers[q.id] === 'number' && <span className="mg-coach-hint"> / 5</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
