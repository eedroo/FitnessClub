import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { getTranslations } from 'next-intl/server';
import { ChevronRight, ClipboardList, Sparkles, TriangleAlert } from 'lucide-react';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { requireStudentAccess } from '@/lib/coach/server';
import { displayName } from '@/lib/coach/notify';
import { coachAiAvailable, coachAiQuota } from '@/lib/coach/ai';
import { AI_PENDING_STALE_MS } from '@/lib/entitlements/limits';
import { pendingAliveWhere } from '@/lib/ai/queue';
import { anamnesisState, healthFlags } from '@/lib/coach/anamnesis';
import { suggestBrief } from '@/lib/coach/brief';
import { generateBlock } from '@/lib/coach/brief-edit';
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
  const profile = toProfileData(profileRow);
  const suggestion = suggestBrief(profile);
  // R75: um só motivo para o botão desligado (pedido em curso, IA indisponível, sem gerações).
  const block = generateBlock({ available, quotaAllowed: quota.allowed, pending });
  const state = anamnesisState(health);
  return (
    <>
      <BodyHeader title={t('titleFor', { name })} backHref={`/coach/students/${studentId}`} backLabel={name} />
      <div className="mg-body-shell__main mg-brief-page">
        <p className="mg-coach-hint">{t(profileRow ? 'sub' : 'subNoProfile')}</p>
        {pending > 0 && (
          <div className="mg-workout-row mg-coach-anamnesis-card mg-brief-pending" role="status">
            <Sparkles size={22} aria-hidden="true" />
            <span className="mg-workout-row__text">
              <span className="mg-workout-row__name">{t('pendingTitle')}</span>
              <span className="mg-workout-row__meta">{t('pendingSub')}</span>
            </span>
            <Link href="/coach/programs" className="mg-brief-pending__link" aria-label={t('pendingSeeAria')}>
              {t('pendingSee')}
            </Link>
          </div>
        )}
        <Link href={`/coach/students/${studentId}/anamnesis`} className="mg-workout-row mg-coach-anamnesis-card">
          <ClipboardList size={22} aria-hidden="true" />
          <span className="mg-workout-row__text">
            <span className="mg-workout-row__name">{t('anamnesis')}</span>
            <span className="mg-workout-row__meta">{t(`anamnesisState.${state}`)}</span>
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
        {healthFlags(health) && (
          <p className="mg-brief__warn">
            <TriangleAlert size={16} aria-hidden="true" /> {t('healthWarn')}
          </p>
        )}
        <CoachBriefForm
          studentId={studentId}
          suggestion={suggestion}
          level={profile.level}
          block={block}
          quota={available ? { used: quota.used, limit: quota.limit } : null}
          lastFailed={pending === 0 && !!quota.lastFailed}
        />
      </div>
    </>
  );
}
