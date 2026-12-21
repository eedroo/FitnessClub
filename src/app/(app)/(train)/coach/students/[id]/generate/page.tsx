import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { getTranslations } from 'next-intl/server';
import { ChevronRight, ClipboardList, TriangleAlert } from 'lucide-react';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { requireStudentAccess } from '@/lib/coach/server';
import { displayName } from '@/lib/coach/notify';
import { coachAiAvailable, coachAiQuota } from '@/lib/coach/ai';
import { AI_PENDING_STALE_MS } from '@/lib/entitlements/limits';
import { pendingAliveWhere } from '@/lib/ai/queue';
import { anamnesisState, healthFlags } from '@/lib/coach/anamnesis';
import { suggestBrief } from '@/lib/coach/brief';
import { toProfileData } from '@/lib/fitness/profile';
import { BodyHeader } from '@/components/body/BodyHeader';
import { CoachBriefForm } from '@/components/coach/CoachBriefForm';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.generate');
  return { title: t('title') };
}

/**
 * Gerar programa com IA: o coach vê a anamnese (cartão), responde ao briefing com as sugestões e o porquê de cada uma,
 * e a IA prepara um rascunho que só o coach vê até o enviar.
 */
export default async function CoachGeneratePage({ params }: { params: { id: string } }) {
  const { userId } = await bodyPage();
  const studentId = params.id.slice(0, 40);
  await requireStudentAccess(userId, studentId);
  const [t, name, profileRow, health, quota, pending] = await Promise.all([
    getTranslations('coach.generate'),
    displayName(studentId),
    db.trainingProfile.findUnique({ where: { userId: studentId } }),
    db.coachAnamnesis.findUnique({ where: { userId: studentId } }),
    coachAiQuota(userId),
    db.aiRequest.count({ where: { coachId: userId, userId: studentId, kind: 'COACH_PROGRAM', ...pendingAliveWhere(new Date(), AI_PENDING_STALE_MS) } }),
  ]);
  const available = coachAiAvailable();
  const suggestion = suggestBrief(toProfileData(profileRow));
  const blocked = !available || !quota.allowed || pending > 0;
  return (
    <>
      <BodyHeader title={t('title')} backHref={`/coach/students/${studentId}`} backLabel={name} />
      <div className="mg-body-shell__main">
        <p className="mg-coach-hint">{t('intro', { name })}</p>
        <Link href={`/coach/students/${studentId}/anamnesis`} className="mg-workout-row mg-coach-anamnesis-card">
          <ClipboardList size={22} aria-hidden="true" />
          <span className="mg-workout-row__text">
            <span className="mg-workout-row__name">{t('anamnesis')}</span>
            <span className="mg-workout-row__meta">{t(`anamnesisState.${anamnesisState(health)}`)}</span>
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
        {healthFlags(health) && (
          <p className="mg-brief__warn">
            <TriangleAlert size={16} aria-hidden="true" /> {t('healthWarn')}
          </p>
        )}
        <p className="mg-coach-hint">{available ? t('quota', { used: quota.used, limit: quota.limit }) : t('noAi')}</p>
        {pending > 0 && <p className="mg-coach-status mg-coach-status--pending">{t('pending')}</p>}
        {pending === 0 && quota.lastFailed && <p className="mg-coach-hint">{t('lastFailed')}</p>}
        {available && !quota.allowed && <p className="mg-coach-status mg-coach-status--rejected">{t('quotaOut')}</p>}
        <CoachBriefForm studentId={studentId} suggestion={suggestion} disabled={blocked} />
      </div>
    </>
  );
}
