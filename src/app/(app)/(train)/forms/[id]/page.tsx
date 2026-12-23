import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { displayName } from '@/lib/coach/notify';
import type { Answer, FormQuestion } from '@/lib/coach/forms';
import { BodyHeader } from '@/components/body/BodyHeader';
import { CoachFormFill } from '@/components/coach/CoachFormFill';
import { FormAnswers } from '@/components/coach/FormAnswers';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.forms');
  return { title: t('studentTitle') };
}

/** Formulário que o coach enviou ao aluno: responder (com o vínculo ativo) ou ver as respostas dadas. */
export default async function StudentFormPage({ params }: { params: { id: string } }) {
  const { userId } = await bodyPage();
  const r = await db.coachFormResponse.findFirst({
    where: { id: params.id.slice(0, 40), link: { studentId: userId, consentAt: { not: null } } },
    select: { id: true, name: true, questions: true, answers: true, answeredAt: true, link: { select: { coachId: true, status: true } } },
  });
  if (!r) notFound();
  const [t, coach] = await Promise.all([getTranslations('coach.forms'), displayName(r.link.coachId)]);
  const questions = r.questions as FormQuestion[];
  return (
    <>
      <BodyHeader title={r.name} backHref="/" backLabel={t('backMe')} historyBack />
      <div className="mg-body-shell__main">
        <p className="mg-coach-hint">{t('from', { name: coach })}</p>
        {r.answeredAt ? (
          <>
            <p className="mg-form__status mg-form__status--ok">{t('answered')}</p>
            <FormAnswers questions={questions} answers={(r.answers ?? {}) as Record<string, Answer>} />
          </>
        ) : r.link.status === 'ACTIVE' ? (
          <CoachFormFill responseId={r.id} questions={questions} />
        ) : (
          <p className="mg-coach-hint">{t('closed')}</p>
        )}
      </div>
    </>
  );
}
