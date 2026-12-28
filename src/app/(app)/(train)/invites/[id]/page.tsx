import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { isActivityType } from '@/lib/activities/types';
import { friendIds } from '@/lib/social/server';
import { getInvite } from '@/lib/social/invites-server';
import { BodyHeader } from '@/components/body/BodyHeader';
import { Avatar } from '@/components/social/Avatar';
import { ActivityIcon } from '@/components/activities/ActivityIcon';
import { MapClient } from '@/components/invites/MapClient';
import { InviteActions, InviteMenu, RequestButtons } from '@/components/invites/InviteActions';
import { inviteAction, isFull } from '@/lib/social/invite-view';
import { ChevronDown } from 'lucide-react';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('invites');
  return { title: t('title') };
}

/**
 * R70 — Um treino marcado: topo com o tipo, dia, hora e duração; mapa pequeno com o local e «Abrir no mapa»; detalhes;
 * pedidos (só o anfitrião), quem vai e quem ainda não respondeu (só o anfitrião, fechado); um botão principal conforme
 * o estado. O «…» tem «Cancelar o treino», só para o anfitrião.
 */
export default async function InvitePage({ params }: { params: { id: string } }) {
  const { userId, locale } = await bodyPage();
  const [t, ta, data, user, friends] = await Promise.all([
    getTranslations('invites'),
    getTranslations('activities'),
    getInvite(userId, params.id),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
    friendIds(userId),
  ]);
  if (!data) notFound();
  const { invite: i, people } = data;
  const type = isActivityType(i.activityType) ? i.activityType : 'other';
  const timeZone = user?.timezone ?? 'Europe/Lisbon';
  const day = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone });
  const hour = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone });
  const at = new Date(i.startsAt);
  const canAsk = i.visibility === 'PUBLIC' || (i.visibility === 'FRIENDS' && friends.has(i.host.id));
  const action = inviteAction(i, { now: Date.now(), canAsk });
  const live = !i.canceled && at.getTime() >= Date.now();
  const going = people.filter((p) => p.status === 'GOING');
  const requests = people.filter((p) => p.status === 'REQUESTED');
  const pending = people.filter((p) => p.status === 'INVITED');
  const row = (p: { userId: string; handle: string; displayName: string; avatarUrl: string | null }, extra?: React.ReactNode, wide = false) => (
    <li key={p.userId} className={wide ? 'mg-friends__row mg-friends__row--request' : 'mg-friends__row'}>
      <Link href={p.userId === userId ? '/corpo' : `/u/${p.handle}`} className="mg-friends__who">
        <Avatar name={p.displayName} url={p.avatarUrl} size={36} />
        <span className="mg-friends__text">
          <span className="mg-friends__name">{p.displayName}</span>
          <span className="mg-friends__handle">@{p.handle}</span>
        </span>
      </Link>
      {extra}
    </li>
  );
  return (
    <>
      <BodyHeader title={i.title} backHref="/invites" backLabel={t('title')} actions={i.mine && live ? <InviteMenu inviteId={i.id} /> : undefined} />
      <div className="mg-body-shell__main mg-invite">
        <section className="mg-todo-group mg-invite__top" aria-label={t('whenLabel')}>
          <ActivityIcon type={type} size={22} />
          <span className="mg-invites__text">
            <span className="mg-invite__day">{day.format(at)}</span>
            <span className="mg-invites__meta">
              {hour.format(at)}
              {i.durationMin ? ` · ${t('minutes', { n: i.durationMin })}` : ''}
            </span>
            <span className="mg-invites__meta">
              {ta(`types.${type}`)} · {t(`visibility.${i.visibility}`)}
            </span>
          </span>
        </section>

        <section className="mg-todo-group mg-invite__place" aria-label={t('form.place')}>
          <p className="mg-invite-place">{i.place.name}</p>
          <MapClient pins={[{ id: i.id, lat: i.place.lat, lng: i.place.lng, label: i.place.name, type: i.activityType }]} height={160} />
          <a className="mg-btn mg-btn--subtle mg-btn--block" href={`https://www.openstreetmap.org/?mlat=${i.place.lat}&mlon=${i.place.lng}#map=16/${i.place.lat}/${i.place.lng}`} target="_blank" rel="noreferrer">
            {t('openMap')}
          </a>
        </section>

        {i.description && <p className="mg-post__text">{i.description}</p>}

        {i.mine && requests.length > 0 && (
          <section className="mg-todo-group mg-friends__card" aria-labelledby="inv-req">
            <h2 id="inv-req" className="mg-todo-group__title">
              {t('requests')} <span className="mg-todo-group__count">{requests.length}</span>
            </h2>
            {isFull(i) && <p className="mg-coach-hint mg-invite__full">{t('fullHost')}</p>}
            <ul className="mg-friends__list">{requests.map((p) => row(p, <RequestButtons inviteId={i.id} userId={p.userId} full={isFull(i)} />, true))}</ul>
          </section>
        )}

        <section className="mg-todo-group mg-friends__card" aria-labelledby="inv-going">
          <h2 id="inv-going" className="mg-todo-group__title">
            {t('who')} <span className="mg-todo-group__count">{i.maxPeople ? t('countOf', { n: i.going, max: i.maxPeople }) : i.going}</span>
          </h2>
          <ul className="mg-friends__list">
            {row({ userId: i.host.id, ...i.host }, <span className="mg-friends__state">{t('host')}</span>)}
            {going.map((p) => row(p))}
          </ul>
        </section>

        {i.mine && pending.length > 0 && (
          <details className="mg-guide mg-guide--collapsible">
            <summary className="mg-guide__summary">
              <span>{t('waiting')}</span>
              <span className="mg-guide__summary-meta">{pending.length}</span>
              <ChevronDown size={18} className="mg-guide__chevron" aria-hidden="true" />
            </summary>
            <ul className="mg-friends__list">{pending.map((p) => row(p))}</ul>
          </details>
        )}

        <InviteActions inviteId={i.id} title={i.title} button={action.button} block={action.block} />
      </div>
    </>
  );
}
