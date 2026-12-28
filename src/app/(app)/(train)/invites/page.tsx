import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { getTranslations } from 'next-intl/server';
import { Plus } from 'lucide-react';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { listInvites, type InviteView } from '@/lib/social/invites-server';
import { groupInvites, inviteGroup, isFull } from '@/lib/social/invite-view';
import { BodyHeader } from '@/components/body/BodyHeader';
import { InviteRow, type InviteRowData } from '@/components/invites/InviteRow';
import { InviteAnswer } from '@/components/invites/InviteAnswer';
import { InvitesMapView } from '@/components/invites/InvitesMapView';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('invites');
  return { title: t('title') };
}

/**
 * R70 — Treinos marcados: «Foste convidado» (com Vou e Não posso), «Vais», «De amigos e abertos a todos» e, no fim e
 * apagados, os cancelados e os que recusei. Cada grupo pela data. `?view=map` mostra o mapa. O «+» marca um treino.
 */
export default async function InvitesPage({ searchParams }: { searchParams: { view?: string } }) {
  const { userId, locale } = await bodyPage();
  const [t, ts, invites, user] = await Promise.all([getTranslations('invites'), getTranslations('social'), listInvites(userId), db.user.findUnique({ where: { id: userId }, select: { timezone: true } })]);
  const map = searchParams.view === 'map';
  const timeZone = user?.timezone ?? 'Europe/Lisbon';
  const dow = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone });
  const num = new Intl.DateTimeFormat(locale, { day: 'numeric', timeZone });
  const longDay = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone });
  const hour = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone });
  const now = Date.now();
  const tagOf = (i: InviteView) => {
    if (i.canceled) return t('tag.canceled');
    if (i.myStatus === 'DECLINED') return t('tag.declined');
    if (new Date(i.startsAt).getTime() < now) return t('tag.started');
    if (i.myStatus === 'REQUESTED') return t('tag.requested');
    if (isFull(i) && !i.mine && i.myStatus !== 'GOING') return t('tag.full');
    return undefined;
  };
  const rowOf = (i: InviteView): InviteRowData => {
    const at = new Date(i.startsAt);
    return {
      id: i.id,
      title: i.title,
      activityType: i.activityType,
      dayShort: dow.format(at).replace('.', ''),
      dayNum: num.format(at),
      dayLabel: longDay.format(at),
      time: hour.format(at),
      place: i.place.name,
      who: i.mine ? (i.requests ? t('hostingRequests', { n: i.requests }) : t('hostingYou')) : t('by', { name: i.host.displayName }),
      count: i.maxPeople ? t('countOf', { n: i.going, max: i.maxPeople }) : t('going', { n: i.going }),
      tag: tagOf(i),
      faded: inviteGroup(i) === 'gone',
    };
  };
  const live = invites.filter((i) => !i.canceled && i.myStatus !== 'DECLINED');
  return (
    <>
      <BodyHeader
        title={t('title')}
        backHref="/feed"
        backLabel={ts('feed')}
        actions={
          <Link href="/invites/new" className="mg-body-header__icon mg-header-plus" aria-label={t('new')}>
            <Plus size={24} strokeWidth={2} aria-hidden="true" />
          </Link>
        }
      />
      <div className="mg-body-shell__main mg-invites">
        <div className="mg-feed-scope" role="tablist" aria-label={t('title')}>
          <Link href="/invites" replace role="tab" aria-selected={!map} className={!map ? 'mg-feed-scope__tab mg-feed-scope__tab--on' : 'mg-feed-scope__tab'}>
            {t('list')}
          </Link>
          <Link href="/invites?view=map" replace role="tab" aria-selected={map} className={map ? 'mg-feed-scope__tab mg-feed-scope__tab--on' : 'mg-feed-scope__tab'}>
            {t('mapTab')}
          </Link>
        </div>
        {map ? (
          <InvitesMapView rows={live.map((i) => ({ ...rowOf(i), lat: i.place.lat, lng: i.place.lng }))} />
        ) : invites.length ? (
          groupInvites(invites).map(({ group, items }) => (
            <section key={group} className="mg-invites__group" aria-labelledby={`inv-${group}`}>
              <h2 id={`inv-${group}`} className="mg-todo-group__title">
                {t(`groups.${group}`)} <span className="mg-todo-group__count">{items.length}</span>
              </h2>
              <ul className="mg-todo-group mg-invites__list">
                {items.map((i) => (
                  <InviteRow key={i.id} row={rowOf(i)} actions={group === 'invited' && !tagOf(i) ? <InviteAnswer inviteId={i.id} title={i.title} /> : undefined} />
                ))}
              </ul>
            </section>
          ))
        ) : (
          <div className="mg-body-empty">
            <p>{t('empty')}</p>
            <Link href="/invites/new" className="mg-btn mg-btn--primary">
              {t('new')}
            </Link>
          </div>
        )}
      </div>
    </>
  );
}
