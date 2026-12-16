import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ChevronRight } from 'lucide-react';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { getCoachContext } from '@/lib/coach/server';
import { formsAllowed } from '@/lib/coach/permissions';
import type { FormQuestion } from '@/lib/coach/forms';
import { BodyHeader } from '@/components/body/BodyHeader';
import { CoachFormsNew } from '@/components/coach/CoachFormsNew';
import Link from '@/components/ui/Link';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.forms');
  return { title: t('title') };
}

/** Os formulários do coach (modelos): criar a partir do modelo base ou em branco e abrir o editor. Só no plano pago. */
export default async function CoachFormsPage() {
  const { userId } = await bodyPage();
  const ctx = await getCoachContext(userId);
  if (!ctx.profile || !ctx.visible) notFound();
  const t = await getTranslations('coach.forms');
  const allowed = formsAllowed(ctx.profile);
  const forms = allowed
    ? await db.coachForm.findMany({ where: { coachId: userId, archivedAt: null }, orderBy: { updatedAt: 'desc' }, select: { id: true, name: true, questions: true, _count: { select: { responses: true } } } })
    : [];
  return (
    <>
      <BodyHeader title={t('title')} backHref="/coach/programs" backLabel={t('back')} />
      <div className="mg-body-shell__main">
        <p className="mg-coach-hint">{t('intro')}</p>
        {allowed ? (
          <>
            <CoachFormsNew />
            <h2 className="mg-body-section-title">{t('mine')}</h2>
            {forms.length ? (
              <ul className="mg-coach-programs__list">
                {forms.map((f) => (
                  <li key={f.id}>
                    <Link href={`/coach/forms/${f.id}`} className="mg-workout-row">
                      <span className="mg-workout-row__text">
                        <span className="mg-workout-row__name">{f.name}</span>
                        <span className="mg-workout-row__meta">{t('meta', { n: (f.questions as FormQuestion[]).length, sent: f._count.responses })}</span>
                      </span>
                      <ChevronRight size={18} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mg-coach-hint">{t('empty')}</p>
            )}
          </>
        ) : (
          <p className="mg-plan-notice">{t('paidOnly')}</p>
        )}
      </div>
    </>
  );
}
