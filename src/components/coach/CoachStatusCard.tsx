import { getTranslations } from 'next-intl/server';
import Link from '@/components/ui/Link';
import { db } from '@/lib/db';

/**
 * R67 — No Hoje do coach, enquanto não está verificado: falta o documento, o pedido está em análise ou foi recusado
 * (com o motivo). É o que falta para poder convidar alunos.
 */
export async function CoachStatusCard({ userId }: { userId: string }) {
  const p = await db.coachProfile.findUnique({ where: { userId }, select: { status: true, documentId: true, rejectReason: true } });
  if (!p || p.status === 'VERIFIED') return null;
  const t = await getTranslations('coach.statusCard');
  const key = p.status === 'REJECTED' ? 'rejected' : p.documentId ? 'review' : 'missing';
  return (
    <aside className="mg-plan-notice" data-tour="coach-status">
      <h2 className="mg-plan-notice__title">{t(`${key}.title`)}</h2>
      <p className="mg-plan-notice__text">{t(`${key}.text`)}</p>
      {key === 'rejected' && p.rejectReason && <p className="mg-plan-notice__text">{t('reason', { reason: p.rejectReason })}</p>}
      {key !== 'review' && (
        <Link href={key === 'missing' ? '/coach-setup' : '/settings#coach'} className="mg-btn mg-btn--primary">
          {t(`${key}.cta`)}
        </Link>
      )}
    </aside>
  );
}
