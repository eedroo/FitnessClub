import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { requireStudentAccess } from '@/lib/coach/server';
import { displayName } from '@/lib/coach/notify';
import type { Answer, FormQuestion } from '@/lib/coach/forms';
import { formatDayMonth, todayInTz } from '@/lib/dates';
import { BodyHeader } from '@/components/body/BodyHeader';
import { FormAnswers } from '@/components/coach/FormAnswers';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.forms');
  return { title: t('answersTitle') };
}

/** Respostas de um aluno a um formulário (só com vínculo ativo e consentimento). */
export default async function CoachFormAnswersPage({ params }: { params: { id: string; rid: string } }) {
  const { userId, locale } = await bodyPage();
  const studentId = params.id.slice(0, 40);
  const link = await requireStudentAccess(userId, studentId);
  const r = await db.coachFormResponse.findFirst({ where: { id: params.rid.slice(0, 40), linkId: link.id }, select: { name: true, questions: true, answers: true, sentAt: true, answeredAt: true } });
  if (!r) notFound();
  const [t, name, me] = await Promise.all([getTranslations('coach.forms'), displayName(studentId), db.user.findUnique({ where: { id: userId }, select: { timezone: true } })]);
  const day = (d: Date) => formatDayMonth(todayInTz(me?.timezone ?? 'UTC', d), locale);
  return (
    <>
      <BodyHeader title={r.name} backHref={`/coach/students/${studentId}`} backLabel={name} />
      <div className="mg-body-shell__main">
        <p className="mg-coach-hint">{r.answeredAt ? t('answeredOn', { sent: day(r.sentAt), date: day(r.answeredAt) }) : t('waitingSince', { date: day(r.sentAt) })}</p>
        {r.answeredAt && <FormAnswers questions={r.questions as FormQuestion[]} answers={(r.answers ?? {}) as Record<string, Answer>} />}
      </div>
    </>
  );
}
