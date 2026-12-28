import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { getCoachContext } from '@/lib/coach/server';
import { formsAllowed } from '@/lib/coach/permissions';
import type { FormQuestion } from '@/lib/coach/forms';
import { BodyHeader } from '@/components/body/BodyHeader';
import { CoachFormBuilder } from '@/components/coach/CoachFormBuilder';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.forms');
  return { title: t('edit') };
}

/** Editor de um formulário do coach (só o dono, com plano pago). */
export default async function CoachFormPage({ params }: { params: { id: string } }) {
  const { userId } = await bodyPage();
  const ctx = await getCoachContext(userId);
  if (!ctx.profile || !ctx.visible || !formsAllowed(ctx.profile)) notFound();
  const form = await db.coachForm.findFirst({ where: { id: params.id.slice(0, 40), coachId: userId, archivedAt: null }, select: { id: true, name: true, description: true, questions: true } });
  if (!form) notFound();
  const t = await getTranslations('coach.forms');
  return (
    <>
      <BodyHeader title={t('edit')} backHref="/coach/programs?view=forms" backLabel={t('title')} />
      <div className="mg-body-shell__main">
        <CoachFormBuilder id={form.id} initial={{ name: form.name, description: form.description ?? '', questions: form.questions as FormQuestion[] }} />
      </div>
    </>
  );
}
