import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import type { TicketStatus } from '@prisma/client';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { getCoachContext } from '@/lib/coach/server';
import { getConfig } from '@/lib/config/server';
import { BodyHeader } from '@/components/body/BodyHeader';
import { CoachTabs } from '@/components/coach/CoachTabs';
import { TicketList } from '@/components/coach/TicketList';
import { AutoRefresh } from '@/components/coach/AutoRefresh';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.tickets');
  return { title: t('title') };
}

const FILTERS = { open: 'OPEN', answered: 'ANSWERED', resolved: 'RESOLVED' } as const satisfies Record<string, TicketStatus>;

/** Fila de dúvidas do coach: abertas (à espera de resposta), respondidas e resolvidas. Só alunos com vínculo ativo. */
export default async function CoachTicketsPage({ searchParams }: { searchParams: { status?: string } }) {
  const { userId } = await bodyPage();
  const ctx = await getCoachContext(userId);
  if (!ctx.profile || !ctx.visible) notFound();
  const key = (searchParams.status ?? 'open') in FILTERS ? ((searchParams.status ?? 'open') as keyof typeof FILTERS) : 'open';
  const where = { link: { coachId: userId, status: 'ACTIVE' as const, consentAt: { not: null } } };
  const [t, ta, tn, rows, counts, me, cfg] = await Promise.all([
    getTranslations('coach.tickets'),
    getTranslations('coach.area'),
    getTranslations('fitness.nav'),
    db.coachTicket.findMany({
      where: { ...where, status: FILTERS[key] },
      orderBy: { updatedAt: key === 'open' ? 'asc' : 'desc' },
      take: 50,
      select: { id: true, status: true, text: true, updatedAt: true, exercise: { select: { names: true } }, link: { select: { student: { select: { name: true, socialProfile: { select: { displayName: true } } } } } } },
    }),
    db.coachTicket.groupBy({ by: ['status'], where, _count: { _all: true } }),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
    getConfig(),
  ]);
  const count = (s: TicketStatus) => counts.find((c) => c.status === s)?._count._all ?? 0;
  return (
    <>
      <BodyHeader title={t('title')} backHref="/coach/inbox" backLabel={tn('body')} />
      <AutoRefresh seconds={cfg.coach.panelPollSec} />
      <div className="mg-body-shell__main">
        <CoachTabs active="inbox" hidden={ctx.coachMode} />
        <div className="mg-coach-chips" role="group" aria-label={t('title')}>
          {(Object.keys(FILTERS) as (keyof typeof FILTERS)[]).map((k) => (
            <Link key={k} href={`/coach/tickets?status=${k}`} className={k === key ? 'mg-coach-chips__chip mg-coach-chips__chip--on' : 'mg-coach-chips__chip'} aria-current={k === key ? 'true' : undefined}>
              {t(`filter.${k}`, { n: count(FILTERS[k]) })}
            </Link>
          ))}
        </div>
        <TicketList
          rows={rows.map((r) => ({ ...r, who: r.link.student.socialProfile?.displayName || r.link.student.name || '—' }))}
          tz={me?.timezone ?? 'UTC'}
        />
      </div>
    </>
  );
}
