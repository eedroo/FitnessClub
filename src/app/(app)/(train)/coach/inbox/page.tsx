import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import type { TicketStatus } from '@prisma/client';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { getCoachContext } from '@/lib/coach/server';
import { coachStudents } from '@/lib/coach/area';
import { getConfig } from '@/lib/config/server';
import { exerciseName } from '@/lib/fitness/library';
import { QUESTION_FILTERS, inboxTab, messageWhen, questionFilter, sortConversations, sortQuestions, type QuestionFilter, type WhenKind } from '@/lib/coach/inbox';
import { BodyHeader } from '@/components/body/BodyHeader';
import { AutoRefresh } from '@/components/coach/AutoRefresh';
import { Avatar } from '@/components/social/Avatar';
import { ConversationList } from '@/components/coach/ConversationList';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.nav');
  return { title: t('inbox') };
}

const STATUS: Record<QuestionFilter, TicketStatus> = { open: 'OPEN', answered: 'ANSWERED', resolved: 'RESOLVED' };

/**
 * R65 — Mensagens do coach: Conversas (por ler primeiro, depois as mais recentes; quem não tem mensagens no fim) e
 * Dúvidas (Abertas / Respondidas / Resolvidas; abertas da mais antiga). `/coach/tickets` redireciona para aqui.
 */
export default async function CoachInboxPage({ searchParams }: { searchParams: { tab?: string; status?: string } }) {
  const { userId, locale } = await bodyPage();
  const ctx = await getCoachContext(userId);
  if (!ctx.profile || !ctx.visible) notFound();
  const tab = inboxTab(searchParams.tab);
  const filter = questionFilter(searchParams.status);
  const active = { coachId: userId, status: 'ACTIVE' as const, consentAt: { not: null } };
  const [t, tt, cfg, me, counts] = await Promise.all([
    getTranslations('coach.inbox'),
    getTranslations('coach.tickets'),
    getConfig(),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
    db.coachTicket.groupBy({ by: ['status'], where: { link: active }, _count: { _all: true } }),
  ]);
  const tz = me?.timezone ?? 'UTC';
  const count = (f: QuestionFilter) => counts.find((c) => c.status === STATUS[f])?._count._all ?? 0;
  const when = (w: WhenKind) => (w.kind === 'time' ? w.time : w.kind === 'yesterday' ? t('yesterday') : w.kind === 'weekday' ? w.day : w.date);

  let body: React.ReactNode;
  let unreadChats = 0;
  if (tab === 'conversations') {
    const students = await coachStudents(userId);
    const last = students.length
      ? await db.coachMessage.findMany({
          where: { linkId: { in: students.map((r) => r.linkId) }, hiddenAt: null },
          orderBy: { createdAt: 'desc' },
          distinct: ['linkId'],
          select: { linkId: true, senderId: true, text: true, mediaId: true, createdAt: true },
        })
      : [];
    const lastBy = new Map(last.map((m) => [m.linkId, m]));
    unreadChats = students.filter((s) => s.unread > 0).length;
    const rows = sortConversations(students.map((s) => ({ ...s, lastAt: lastBy.get(s.linkId)?.createdAt ?? null })));
    body = (
      <ConversationList
        rows={rows.map((r) => {
          const m = lastBy.get(r.linkId);
          const text = m ? (m.text ? (m.text.length > 70 ? `${m.text.slice(0, 70)}…` : m.text) : t('photo')) : t('noMessages');
          return {
            linkId: r.linkId,
            name: r.name,
            avatarUrl: r.avatarUrl,
            unread: r.unread,
            preview: m && m.senderId === userId ? t('you', { text }) : text,
            when: m ? when(messageWhen(m.createdAt, tz, locale)) : null,
          };
        })}
      />
    );
  } else {
    unreadChats = await db.coachLink.count({ where: { ...active, messages: { some: { senderId: { not: userId }, readAt: null, hiddenAt: null } } } });
    const rows = sortQuestions(
      await db.coachTicket.findMany({
        where: { link: active, status: STATUS[filter] },
        orderBy: { updatedAt: filter === 'open' ? 'asc' : 'desc' },
        take: 50,
        select: {
          id: true,
          text: true,
          createdAt: true,
          updatedAt: true,
          resolvedAt: true,
          exercise: { select: { names: true } },
          link: { select: { student: { select: { name: true, socialProfile: { select: { displayName: true, avatarUrl: true } } } } } },
        },
      }),
      filter,
    );
    const chip = (f: QuestionFilter) => (
      <Link key={f} href={`/coach/inbox?tab=questions&status=${f}`} replace className={f === filter ? 'mg-coach-chips__chip mg-coach-chips__chip--on' : 'mg-coach-chips__chip'} aria-current={f === filter ? 'true' : undefined}>
        {tt(`filter.${f}`, { n: count(f) })}
      </Link>
    );
    body = (
      <>
        <div className="mg-coach-chips mg-inbox__filters" role="group" aria-label={t('questions')}>
          {QUESTION_FILTERS.map(chip)}
        </div>
        {rows.length ? (
          <ul className="mg-todo-group mg-inbox__list">
            {rows.map((r) => {
              const who = r.link.student.socialProfile?.displayName || r.link.student.name || '—';
              const at = filter === 'open' ? r.createdAt : filter === 'resolved' ? (r.resolvedAt ?? r.updatedAt) : r.updatedAt;
              return (
                <li key={r.id}>
                  <Link href={`/tickets/${r.id}`} className={filter === 'open' ? 'mg-inbox__row mg-inbox__row--unread' : 'mg-inbox__row'}>
                    <Avatar name={who} url={r.link.student.socialProfile?.avatarUrl ?? null} size={44} />
                    <span className="mg-inbox__text">
                      <span className="mg-inbox__name">
                        {who} · {exerciseName(r.exercise.names as Record<string, string>, locale)}
                      </span>
                      <span className="mg-inbox__preview">{r.text.length > 80 ? `${r.text.slice(0, 80)}…` : r.text}</span>
                    </span>
                    <span className="mg-inbox__side">
                      <span className="mg-inbox__when">{when(messageWhen(at, tz, locale))}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mg-coach-hint">{t(`questionsEmpty.${filter}`)}</p>
        )}
      </>
    );
  }
  const open = count('open');
  const tabLink = (k: 'conversations' | 'questions', label: string) => (
    <Link href={k === 'conversations' ? '/coach/inbox' : '/coach/inbox?tab=questions'} replace className={tab === k ? 'mg-todo-tabs__tab mg-todo-tabs__tab--on' : 'mg-todo-tabs__tab'} aria-current={tab === k ? 'page' : undefined} data-tour={`coach-inbox-${k}`}>
      {label}
    </Link>
  );
  return (
    <>
      <BodyHeader title={t('title')} />
      <AutoRefresh seconds={cfg.coach.panelPollSec} />
      <div className="mg-body-shell__main mg-inbox">
        <nav className="mg-todo-tabs" aria-label={t('title')}>
          {tabLink('conversations', unreadChats ? t('tabConversationsN', { n: unreadChats }) : t('conversations'))}
          {tabLink('questions', open ? t('tabQuestionsN', { n: open }) : t('questions'))}
        </nav>
        {body}
      </div>
    </>
  );
}
