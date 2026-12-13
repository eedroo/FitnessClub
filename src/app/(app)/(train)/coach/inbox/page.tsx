import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ChevronRight, CircleHelp } from 'lucide-react';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { getCoachContext } from '@/lib/coach/server';
import { coachStudents } from '@/lib/coach/area';
import { getConfig } from '@/lib/config/server';
import { formatInstant } from '@/lib/dates';
import { BodyHeader } from '@/components/body/BodyHeader';
import { CoachTabs } from '@/components/coach/CoachTabs';
import { AutoRefresh } from '@/components/coach/AutoRefresh';
import { Avatar } from '@/components/social/Avatar';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.nav');
  return { title: t('inbox') };
}

/** Área do coach › Mensagens: conversas com os alunos ativos (por ler primeiro, depois as mais recentes) e as dúvidas. */
export default async function CoachInboxPage() {
  const { userId, locale } = await bodyPage();
  const ctx = await getCoachContext(userId);
  if (!ctx.profile || !ctx.visible) notFound();
  const [t, ta, tn, rows, cfg, me, openTickets] = await Promise.all([
    getTranslations('coach.inbox'),
    getTranslations('coach.area'),
    getTranslations('fitness.nav'),
    coachStudents(userId),
    getConfig(),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
    db.coachTicket.count({ where: { status: 'OPEN', link: { coachId: userId, status: 'ACTIVE', consentAt: { not: null } } } }),
  ]);
  // Última mensagem visível de cada conversa.
  const last = rows.length
    ? await db.coachMessage.findMany({
        where: { linkId: { in: rows.map((r) => r.linkId) }, hiddenAt: null },
        orderBy: { createdAt: 'desc' },
        distinct: ['linkId'],
        select: { linkId: true, senderId: true, text: true, mediaId: true, createdAt: true },
      })
    : [];
  const lastBy = new Map(last.map((m) => [m.linkId, m]));
  const sorted = [...rows].sort((a, b) => {
    if (!!b.unread !== !!a.unread) return b.unread ? 1 : -1;
    return (lastBy.get(b.linkId)?.createdAt.getTime() ?? 0) - (lastBy.get(a.linkId)?.createdAt.getTime() ?? 0);
  });
  const tz = me?.timezone ?? 'UTC';
  const preview = (linkId: string) => {
    const m = lastBy.get(linkId);
    if (!m) return t('noMessages');
    const body = m.text ? (m.text.length > 70 ? `${m.text.slice(0, 70)}…` : m.text) : t('photo');
    return m.senderId === userId ? t('you', { text: body }) : body;
  };
  return (
    <>
      <BodyHeader title={t('title')} backHref={ctx.coachMode ? undefined : '/corpo'} backLabel={tn('body')} />
      <AutoRefresh seconds={cfg.coach.panelPollSec} />
      <div className="mg-body-shell__main">
        <CoachTabs active="inbox" hidden={ctx.coachMode} />
        <Link href="/coach/tickets" className="mg-workout-row mg-coach-inbox__tickets">
          <CircleHelp size={22} aria-hidden="true" />
          <span className="mg-workout-row__text">
            <span className="mg-workout-row__name">{t('tickets')}</span>
            <span className="mg-workout-row__meta">{openTickets ? t('ticketsOpen', { n: openTickets }) : t('ticketsNone')}</span>
          </span>
          {openTickets > 0 && <span className="mg-coach-inbox__count">{openTickets}</span>}
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
        <h2 className="mg-body-section-title">{t('conversations')}</h2>
        {sorted.length ? (
          <ul className="mg-coach-programs__list">
            {sorted.map((r) => {
              const m = lastBy.get(r.linkId);
              return (
                <li key={r.linkId}>
                  <Link href={`/chat/${r.linkId}`} className={r.unread ? 'mg-workout-row mg-coach-inbox__row mg-coach-inbox__row--unread' : 'mg-workout-row mg-coach-inbox__row'}>
                    <Avatar name={r.name} url={r.avatarUrl} size={40} />
                    <span className="mg-workout-row__text">
                      <span className="mg-workout-row__name">{r.name}</span>
                      <span className="mg-workout-row__meta">{preview(r.linkId)}</span>
                    </span>
                    <span className="mg-coach-inbox__side">
                      {m && <span className="mg-coach-inbox__time">{formatInstant(m.createdAt.toISOString(), tz, locale, 'date')}</span>}
                      {r.unread > 0 && <span className="mg-coach-inbox__count">{r.unread}</span>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mg-coach-hint">{ta('noStudents')}</p>
        )}
      </div>
    </>
  );
}
