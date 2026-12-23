import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { getTrainingProfile } from '@/lib/fitness/queries';
import { toProfileData } from '@/lib/fitness/profile';
import { getCoachContext } from '@/lib/coach/server';
import { displayName } from '@/lib/coach/notify';
import { BodyHeader } from '@/components/body/BodyHeader';
import { AnamnesisForm } from '@/components/coach/AnamnesisForm';
import { anamnesisBodyInitial } from '@/lib/coach/anamnesis-body-server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.anamnesis');
  return { title: t('title') };
}

/** Anamnese do aluno (só com coach ativo): perfil de treino + saúde. */
export default async function AnamnesisPage() {
  const { userId, locale } = await bodyPage();
  const ctx = await getCoachContext(userId);
  if (!ctx.studentLink) notFound();
  const [t, tn, profile, health, user, coachName, initialBody] = await Promise.all([
    getTranslations('coach.anamnesis'),
    getTranslations('fitness.nav'),
    getTrainingProfile(userId),
    db.coachAnamnesis.findUnique({ where: { userId } }),
    db.user.findUnique({ where: { id: userId }, select: { wellbeingConsentAt: true } }),
    displayName(ctx.studentLink.coachId),
    anamnesisBodyInitial(userId, locale),
  ]);
  return (
    <>
      <BodyHeader title={t('title')} backHref="/" backLabel={tn('body')} historyBack />
      <div className="mg-body-shell__main">
        <AnamnesisForm
          coachName={coachName}
          initialProfile={toProfileData(profile)}
          initialHealth={{
            injuries: health?.injuries ?? null,
            limitations: health?.limitations ?? null,
            conditions: health?.conditions ?? null,
            clearance: health?.clearance ?? null,
            notes: health?.notes ?? null,
          }}
          weightAllowed={!!user?.wellbeingConsentAt}
          initialBody={initialBody}
        />
      </div>
    </>
  );
}
