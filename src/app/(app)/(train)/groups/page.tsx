import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { getTranslations } from 'next-intl/server';
import { Check, Plus } from 'lucide-react';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { ensureProfile } from '@/lib/social/server';
import { weekStats } from '@/lib/gamification/server';
import { goalProgress, type GoalKind } from '@/lib/social/groups';
import { todayInTz } from '@/lib/dates';
import { weekStartOf } from '@/lib/weeks';
import { BodyHeader } from '@/components/body/BodyHeader';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('groups');
  return { title: t('title') };
}

/**
 * R71 — Grupos: «Os teus grupos» com o que já fiz esta semana para a meta de cada um (os meus números calculados uma
 * só vez, com `weekStats` e `statFor`) e «Abertos a todos» com a meta, os membros e a descrição. O «+» cria um grupo.
 */
export default async function GroupsPage() {
  const { userId, locale } = await bodyPage();
  await ensureProfile(userId);
  const user = await db.user.findUnique({ where: { id: userId }, select: { timezone: true } });
  const weekStart = weekStartOf(todayInTz(user?.timezone ?? 'Europe/Lisbon'));
  const [t, ts, mine, open, [myStat]] = await Promise.all([
    getTranslations('groups'),
    getTranslations('social'),
    db.group.findMany({
      where: { members: { some: { userId } } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, goalKind: true, goalTarget: true, _count: { select: { members: true } } },
    }),
    db.group.findMany({
      where: { isPublic: true, members: { none: { userId } } },
      orderBy: { members: { _count: 'desc' } },
      take: 30,
      select: { id: true, name: true, description: true, goalKind: true, goalTarget: true, _count: { select: { members: true } } },
    }),
    weekStats([userId], weekStart),
  ]);
  const num = new Intl.NumberFormat(locale);
  const goal = (g: { goalKind: GoalKind; goalTarget: number }) => t(`goalCount.${g.goalKind}`, { n: g.goalTarget });
  return (
    <>
      <BodyHeader
        title={t('title')}
        backHref="/feed"
        backLabel={ts('feed')}
        actions={
          <Link href="/groups/new" className="mg-body-header__icon mg-header-plus" aria-label={t('new')}>
            <Plus size={24} strokeWidth={2} aria-hidden="true" />
          </Link>
        }
      />
      <div className="mg-body-shell__main mg-groups">
        <section className="mg-groups__section" aria-labelledby="g-mine">
          <h2 id="g-mine" className="mg-todo-group__title">
            {t('yours')} {mine.length > 0 && <span className="mg-todo-group__count">{mine.length}</span>}
          </h2>
          {mine.length ? (
            <ul className="mg-todo-group mg-groups__list">
              {mine.map((g) => {
                const p = goalProgress(myStat, g.goalKind, g.goalTarget);
                return (
                  <li key={g.id}>
                    <Link href={`/groups/${g.id}`} className="mg-groups__row">
                      <span className="mg-groups__text">
                        <span className="mg-groups__name">{g.name}</span>
                        <span className="mg-groups__meta">
                          {goal(g)} · {t('members', { n: g._count.members })}
                        </span>
                        <span className="mg-groups__progress">
                          <span className="mg-groups__bar" aria-hidden="true">
                            <span className="mg-groups__fill" style={{ width: `${Math.round(p.progress * 100)}%` }} />
                          </span>
                          <span className="mg-groups__mine">
                            {p.met && <Check size={14} aria-hidden="true" />}
                            {t('mineOf', { value: num.format(p.value), target: t(`count.${g.goalKind}`, { n: g.goalTarget }) })}
                          </span>
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="mg-body-empty">
              <p>{t('noneMine')}</p>
              <Link href="/groups/new" className="mg-btn mg-btn--primary">
                {t('new')}
              </Link>
            </div>
          )}
        </section>
        {open.length > 0 && (
          <section className="mg-groups__section" aria-labelledby="g-open">
            <h2 id="g-open" className="mg-todo-group__title">
              {t('openToAll')}
            </h2>
            <ul className="mg-todo-group mg-groups__list">
              {open.map((g) => (
                <li key={g.id}>
                  <Link href={`/groups/${g.id}`} className="mg-groups__row">
                    <span className="mg-groups__text">
                      <span className="mg-groups__name">{g.name}</span>
                      <span className="mg-groups__meta">
                        {goal(g)} · {t('members', { n: g._count.members })}
                      </span>
                      {g.description && <span className="mg-groups__meta">{g.description}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
