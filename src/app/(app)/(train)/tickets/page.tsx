import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { BodyHeader } from '@/components/body/BodyHeader';
import { TicketList } from '@/components/coach/TicketList';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.tickets');
  return { title: t('mine') };
}

/** As minhas dúvidas para o coach (também as de vínculos já terminados, só para ler). */
export default async function MyTicketsPage() {
  const { userId } = await bodyPage();
  const [t, tn, rows, me] = await Promise.all([
    getTranslations('coach.tickets'),
    getTranslations('fitness.nav'),
    db.coachTicket.findMany({ where: { studentId: userId }, orderBy: { updatedAt: 'desc' }, take: 50, select: { id: true, status: true, text: true, updatedAt: true, exercise: { select: { names: true } } } }),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
  ]);
  return (
    <>
      <BodyHeader title={t('mine')} backHref="/corpo" backLabel={tn('body')} />
      <div className="mg-body-shell__main">
        <p className="mg-coach-hint">{t('mineHint')}</p>
        <TicketList rows={rows} tz={me?.timezone ?? 'UTC'} />
      </div>
    </>
  );
}
