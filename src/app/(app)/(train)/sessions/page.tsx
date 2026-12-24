import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { bodyPage } from '@/lib/fitness/page';
import { listSessions, monthAggregates, sessionPrCounts } from '@/lib/fitness/queries';
import { listActivities } from '@/lib/activities/queries';
import { trainedDates } from '@/lib/body/queries';
import { todayInTz } from '@/lib/dates';
import { db } from '@/lib/db';
import { HISTORY_PAGE, historyPages, historyType, monthTotals, type HistoryType } from '@/lib/fitness/history';
import { Plus } from 'lucide-react';
import Link from '@/components/ui/Link';
import { BodyHeader } from '@/components/body/BodyHeader';
import { HistoryList } from '@/components/body/HistoryList';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('fitness.sessions');
  return { title: t('title') };
}

/**
 * R53 — Sessões: filtro Tudo/Treinos/Atividades (`?type=`), meses com totais agregados, «+» para registar uma atividade
 * e «Mostrar mais antigas» (`?more=N`, mais 200 de cada vez).
 */
export default async function SessionsRoute({ searchParams }: { searchParams: { type?: string; more?: string } }) {
  const { userId, locale } = await bodyPage();
  const type = historyType(searchParams.type);
  const pages = historyPages(searchParams.more);
  const take = HISTORY_PAGE * pages;
  const [t, th, ta, sessions, activities, agg, trained, me] = await Promise.all([
    getTranslations('fitness.sessions'),
    getTranslations('fitness.timeline'),
    getTranslations('activities'),
    type === 'activities' ? Promise.resolve([]) : listSessions(userId, take),
    type === 'workouts' ? Promise.resolve([]) : listActivities(userId, take),
    monthAggregates(userId),
    trainedDates(userId),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
  ]);
  const prs = await sessionPrCounts(sessions.map((s) => s.id));
  const hasMore = sessions.length === take || activities.length === take;
  const href = (v: { type?: HistoryType; more?: number }) => {
    const q = new URLSearchParams();
    const ty = v.type ?? type;
    if (ty !== 'all') q.set('type', ty);
    if (v.more && v.more > 1) q.set('more', String(v.more));
    const qs = q.toString();
    return qs ? `/sessions?${qs}` : '/sessions';
  };
  const filters: HistoryType[] = ['all', 'workouts', 'activities'];
  return (
    <>
      <BodyHeader
        title={t('title')}
        actions={
          <Link href="/activities/new" className="mg-body-header__icon mg-header-plus" aria-label={ta('add')}>
            <Plus size={22} aria-hidden="true" />
          </Link>
        }
      />
      <div className="mg-body-shell__main">
        <nav className="mg-segmented mg-history__filter" aria-label={th('filter')}>
          <div className="mg-segmented__track">
            {filters.map((f) => (
              <Link key={f} href={href({ type: f })} className={`mg-segmented__option${f === type ? ' mg-segmented__option--active' : ''}`} aria-current={f === type ? 'page' : undefined} replace scroll={false}>
                {th(`filters.${f}`)}
              </Link>
            ))}
          </div>
        </nav>
        <HistoryList sessions={sessions} activities={activities} totals={monthTotals(agg.sessions, agg.activities, type)} type={type} locale={locale} today={todayInTz(me?.timezone ?? 'UTC')} trained={trained} prs={prs} />
        {hasMore && (
          <Link href={href({ more: pages + 1 })} className="mg-btn mg-btn--subtle mg-btn--block" scroll={false}>
            {th('more')}
          </Link>
        )}
      </div>
    </>
  );
}
