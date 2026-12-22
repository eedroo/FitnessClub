import Link from '@/components/ui/Link';
import { getTranslations } from 'next-intl/server';
import { ChevronDown } from 'lucide-react';
import { db } from '@/lib/db';
import { coachAiAvailable, coachAiQuota } from '@/lib/coach/ai';
import { generateWeeklyNow } from '@/actions/coach-ai';
import { GlassCard } from '@/components/ui/GlassCard';
import { CoachAiButton } from './CoachAiButton';

/** Hoje › resumo da semana da IA (só para o coach), retrospetivas por aprovar e quota do mês. */
export async function CoachWeeklyCard({ coachId, names }: { coachId: string; names: Map<string, string> }) {
  if (!coachAiAvailable()) return null;
  const [t, weekly, pending, quota] = await Promise.all([
    getTranslations('coach.ai'),
    db.aiRequest.findFirst({ where: { coachId, userId: coachId, kind: 'COACH_WEEKLY' }, orderBy: { weekStart: 'desc' }, select: { status: true, result: true, weekStart: true } }),
    db.aiRequest.count({ where: { coachId, kind: 'COACH_RETRO', status: 'DONE', approvedAt: null } }),
    coachAiQuota(coachId),
  ]);
  const result = weekly?.status === 'DONE' ? (weekly.result as { summary: string; highlights: { studentId: string; note: string }[] }) : null;
  return (
    <GlassCard title={t('weeklyTitle')}>
      {result ? (
        // R34: retrátil: fechado, o começo do resumo; aberto, o resumo inteiro e a nota de cada aluno.
        <details className="mg-coach-weekly__fold">
          <summary>
            <p className="mg-coach-ai__summary mg-coach-weekly__summary">{result.summary}</p>
            <span className="mg-coach-weekly__toggle">
              {result.highlights.length ? t('weeklyMore', { n: result.highlights.length }) : t('weeklyMoreText')}
              <ChevronDown size={16} className="mg-coach-weekly__chevron" aria-hidden="true" />
            </span>
          </summary>
          {result.highlights.length > 0 && (
            <ul className="mg-coach-ai__list">
              {result.highlights.map((h) => (
                <li key={h.studentId}>
                  <strong>{names.get(h.studentId) ?? t('formerStudent')}</strong> · {h.note}
                </li>
              ))}
            </ul>
          )}
        </details>
      ) : (
        <p className="mg-coach-hint">{weekly?.status === 'PENDING' ? t('weeklyPending') : t('weeklyNone')}</p>
      )}
      <div className="mg-coach-list__actions">
        {pending > 0 && (
          <Link href="/coach/ai" className="mg-coach-chips__chip mg-coach-chips__chip--on">
            {t('pendingRetros', { n: pending })}
          </Link>
        )}
        {(!weekly || weekly.status === 'FAILED' || !result) && weekly?.status !== 'PENDING' && <CoachAiButton action={generateWeeklyNow} label={t('generateWeekly')} />}
      </div>
      <p className="mg-coach-hint">{t('quota', { used: quota.used, limit: quota.limit })}</p>
    </GlassCard>
  );
}
