import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { addDays, formatDateRange, todayInTz } from '@/lib/dates';
import { weekStartOf } from '@/lib/weeks';
import { groupAccess, ranking, topWithMe } from '@/lib/social/groups';
import { Check } from 'lucide-react';
import { GroupMenu } from '@/components/groups/GroupMenu';
import { weekStats } from '@/lib/gamification/server';
import { BodyHeader } from '@/components/body/BodyHeader';
import { Avatar } from '@/components/social/Avatar';
import { GroupActions } from '@/components/groups/GroupActions';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('groups');
  return { title: t('title') };
}

/**
 * R71 — Um grupo: nome, descrição e membros; cartão com a meta da semana e quantos já cumpriram; «Convidar» partilha o
 * link; «Esta semana» com posição, nome, valor, barra e visto (cinco e «Ver os N»; a minha linha aparece se estiver
 * mais abaixo). «…»: dono edita e tira pessoas; os outros saem. Quem não é membro de um grupo público vê só a meta e
 * quantos são, com «Entrar no grupo» (sem nomes nem fotos).
 */
export default async function GroupPage({ params, searchParams }: { params: { id: string }; searchParams: { all?: string } }) {
  const { userId, locale } = await bodyPage();
  const [t, group, user] = await Promise.all([
    getTranslations('groups'),
    db.group.findUnique({ where: { id: params.id }, select: { id: true, name: true, description: true, isPublic: true, ownerId: true, code: true, goalKind: true, goalTarget: true, members: { select: { userId: true } } } }),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
  ]);
  if (!group) notFound();
  const access = groupAccess(group.members.some((m) => m.userId === userId), group.isPublic);
  if (access === 'none') notFound();
  const member = access === 'member';
  const owner = group.ownerId === userId;
  const weekStart = weekStartOf(todayInTz(user?.timezone ?? 'Europe/Lisbon'));
  const ids = group.members.map((m) => m.userId);
  // Nomes, fotos e números só para membros.
  const [stats, profiles] = member
    ? await Promise.all([weekStats(ids, weekStart), db.socialProfile.findMany({ where: { userId: { in: ids } }, select: { userId: true, handle: true, displayName: true, avatarUrl: true } })])
    : [[], []];
  const people = new Map(profiles.map((p) => [p.userId, p]));
  const ranked = ranking(stats, group.goalKind, group.goalTarget).filter((r) => people.has(r.userId));
  const met = ranked.filter((r) => r.met).length;
  const all = searchParams.all === '1';
  const view = all ? { top: ranked, me: null, hidden: 0 } : topWithMe(ranked, userId);
  const num = new Intl.NumberFormat(locale);
  const row = (r: (typeof ranked)[number]) => {
    const p = people.get(r.userId)!;
    const label = t('rowLabel', { place: r.place, name: p.displayName, value: t(`count.${group.goalKind}`, { n: r.value }) }) + (r.met ? `, ${t('met')}` : '');
    return (
      <li key={r.userId}>
        <Link href={r.userId === userId ? '/corpo' : `/u/${p.handle}`} className={r.userId === userId ? 'mg-group-week__row mg-group-week__row--me' : 'mg-group-week__row'} aria-label={label}>
          <span className="mg-rank__pos" aria-hidden="true">
            {r.place}
          </span>
          <Avatar name={p.displayName} url={p.avatarUrl} size={36} />
          <span className="mg-groups__text" aria-hidden="true">
            <span className="mg-groups__name">{r.userId === userId ? t('you') : p.displayName}</span>
            <span className="mg-groups__bar">
              <span className="mg-groups__fill" style={{ width: `${Math.round(r.progress * 100)}%` }} />
            </span>
          </span>
          <span className="mg-group-week__value" aria-hidden="true">
            {t(`count.${group.goalKind}`, { n: r.value })}
          </span>
          <span className="mg-group-week__met" aria-hidden="true">
            {r.met && <Check size={18} />}
          </span>
        </Link>
      </li>
    );
  };
  return (
    <>
      <BodyHeader
        title={group.name}
        backHref="/groups"
        backLabel={t('title')}
        actions={
          member ? (
            <GroupMenu
              groupId={group.id}
              owner={owner}
              people={owner ? ranked.filter((r) => r.userId !== userId).map((r) => people.get(r.userId)!) : []}
            />
          ) : undefined
        }
      />
      <div className="mg-body-shell__main mg-groups">
        <div className="mg-group-head">
          {group.description && <p className="mg-group-head__desc">{group.description}</p>}
          <p className="mg-groups__meta">
            {t('members', { n: group.members.length })} · {group.isPublic ? t('form.public') : t('private')}
          </p>
        </div>
        <section className="mg-todo-group mg-group-goal" aria-label={t('weekGoal', { range: formatDateRange(weekStart, addDays(weekStart, 6), locale) })}>
          <span className="mg-group-goal__label">{t('weekGoal', { range: formatDateRange(weekStart, addDays(weekStart, 6), locale) })}</span>
          <span className="mg-group-goal__value">{t(`goalCount.${group.goalKind}`, { n: group.goalTarget })}</span>
          {member && (
            <>
              <span className="mg-group-goal__meta">{t('metCount', { met, n: ranked.length })}</span>
              <span className="mg-groups__bar" aria-hidden="true">
                <span className="mg-groups__fill" style={{ width: `${ranked.length ? Math.round((met / ranked.length) * 100) : 0}%` }} />
              </span>
            </>
          )}
        </section>
        <GroupActions groupId={group.id} code={member ? group.code : null} member={member} owner={owner} joinable={group.isPublic} />
        {member ? (
          <section className="mg-groups__section" aria-labelledby="g-week">
            <h2 id="g-week" className="mg-todo-group__title">
              {t('thisWeek')}
            </h2>
            <ol className="mg-todo-group mg-groups__list">
              {view.top.map(row)}
              {view.me && view.me.place > view.top.length + 1 ? (
                <>
                  <li className="mg-group-week__gap" aria-hidden="true">
                    ⋯
                  </li>
                  {row(view.me)}
                </>
              ) : (
                view.me && row(view.me)
              )}
            </ol>
            {view.hidden > 0 && (
              <Link href={`/groups/${group.id}?all=1`} replace scroll={false} className="mg-btn mg-btn--subtle mg-btn--block">
                {t('seeAll', { n: ranked.length })}
              </Link>
            )}
          </section>
        ) : (
          <p className="mg-coach-hint">{t('visitorHint')}</p>
        )}
      </div>
    </>
  );
}
