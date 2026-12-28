'use client';

import { finishFlow } from '@/lib/go-back';
import { useMemo, useState, useTransition } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Check, ChevronDown, ChevronRight, Clock, MapPin, Search, UserPlus } from 'lucide-react';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { createInvite, searchPlaces } from '@/actions/invites';
import { ACTIVITY_GROUPS, ACTIVITY_KEYS, activityGroup } from '@/lib/activities/types';
import type { Place } from '@/lib/social/invites';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { TextInput } from '@/components/ui/TextInput';

const InviteMap = dynamic(() => import('./InviteMap').then((m) => m.InviteMap), { ssr: false });

/**
 * R70 — Marcar um treino: título, tipo, quando (folha com dia, hora e duração), onde (folha com a pesquisa e o mapa),
 * quem pode ver e convidar amigos (folha com pesquisa e escolha de vários; só com amigos). Em «Mais opções»: máximo de
 * pessoas e detalhes. Limites de sempre: de hoje a daqui a 60 dias, 2 a 100 pessoas.
 */
export function InviteForm({ today, maxDay, friends }: { today: string; maxDay: string; friends: { userId: string; handle: string; displayName: string }[] }) {
  const t = useTranslations('invites');
  const ta = useTranslations('activities');
  const te = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [v, setV] = useState({
    title: '',
    description: '',
    activityType: 'traditional_strength',
    date: today,
    time: '08:00',
    durationMin: '60',
    visibility: 'FRIENDS' as 'PUBLIC' | 'FRIENDS' | 'DIRECT',
    maxPeople: '',
  });
  const [place, setPlace] = useState<Place | null>(null);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Place[] | null>(null);
  const [invitees, setInvitees] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'when' | 'where' | 'friends' | null>(null);
  const [friendQ, setFriendQ] = useState('');
  const [searching, startSearch] = useTransition();
  const [pending, start] = useTransition();
  const typeOptions = useMemo(
    () => ACTIVITY_GROUPS.map((g) => ({ group: ta(`groups.${g}`), keys: ACTIVITY_KEYS.filter((k) => activityGroup(k) === g) })),
    [ta],
  );
  const whenLabel = useMemo(() => {
    const d = new Date(`${v.date}T12:00:00Z`);
    const day = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d);
    return `${day} · ${v.time}${v.durationMin ? ` · ${t('minutes', { n: Number(v.durationMin) })}` : ''}`;
  }, [v.date, v.time, v.durationMin, locale, t]);
  const shownFriends = friends.filter((f) => !friendQ.trim() || foldText(`${f.displayName} ${f.handle}`).includes(foldText(friendQ.trim())));
  const needGuest = v.visibility === 'DIRECT' && !invitees.length;

  const search = () =>
    startSearch(async () => {
      setError(null);
      const res = await searchPlaces(q);
      if (!res.ok) return setError(te(res.error));
      setFound(res.data);
    });

  const save = () =>
    start(async () => {
      if (!place) return setError(t('errors.place'));
      if (needGuest) return setError(t('form.needGuest'));
      const res = await createInvite({
        title: v.title,
        description: v.description || null,
        activityType: v.activityType,
        date: v.date,
        time: v.time,
        durationMin: v.durationMin ? Number(v.durationMin) : null,
        place,
        visibility: v.visibility,
        maxPeople: v.maxPeople ? Number(v.maxPeople) : null,
        invitees,
      });
      if (!res.ok) return setError(te(res.error));
      finishFlow(router, `/invites/${res.data.id}`);
    });

  const pickRow = (key: 'when' | 'where' | 'friends', label: string, value: string, Icon: typeof Clock) => (
    <button type="button" className="mg-invite-form__row" aria-haspopup="dialog" onClick={() => setSheet(key)}>
      <Icon size={20} className="mg-invite-form__icon" aria-hidden="true" />
      <span className="mg-invite-form__label">{label}</span>
      <span className="mg-invite-form__value">{value}</span>
      <ChevronRight size={18} className="mg-friends__chevron" aria-hidden="true" />
    </button>
  );

  return (
    <div className="mg-activity-form mg-invite-form">
      <label className="mg-activity-form__field">
        {t('form.title')}
        <TextInput value={v.title} maxLength={60} placeholder={t('form.titlePlaceholder')} onChange={(e) => setV({ ...v, title: e.target.value })} />
      </label>
      <label className="mg-activity-form__field">
        {t('form.type')}
        <select className="mg-input" value={v.activityType} onChange={(e) => setV({ ...v, activityType: e.target.value })}>
          {typeOptions.map((g) => (
            <optgroup key={g.group} label={g.group}>
              {g.keys.map((k) => (
                <option key={k} value={k}>
                  {ta(`types.${k}`)}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>

      <div className="mg-todo-group mg-invite-form__rows">
        {pickRow('when', t('form.when'), whenLabel, Clock)}
        {pickRow('where', t('form.place'), place?.name ?? t('form.placeChoose'), MapPin)}
        {friends.length > 0 && pickRow('friends', t('form.inviteFriends'), invitees.length ? t('form.invited', { n: invitees.length }) : t('form.nobody'), UserPlus)}
      </div>

      <SegmentedControl
        name="visibility"
        legend={t('form.who')}
        value={v.visibility}
        onChange={(x) => setV({ ...v, visibility: x as typeof v.visibility })}
        options={[
          { value: 'FRIENDS', label: t('visibility.FRIENDS') },
          { value: 'PUBLIC', label: t('visibility.PUBLIC') },
          { value: 'DIRECT', label: t('visibility.DIRECT') },
        ]}
      />

      <details className="mg-guide mg-guide--collapsible">
        <summary className="mg-guide__summary">
          <span>{t('form.more')}</span>
          <ChevronDown size={18} className="mg-guide__chevron" aria-hidden="true" style={{ marginLeft: 'auto' }} />
        </summary>
        <div className="mg-invite-form__more">
          <label className="mg-activity-form__field">
            {t('form.maxPeople')}
            <input className="mg-input" type="number" inputMode="numeric" min={2} max={100} placeholder="—" value={v.maxPeople} onChange={(e) => setV({ ...v, maxPeople: e.target.value })} />
          </label>
          <label className="mg-activity-form__field">
            {t('form.description')}
            <textarea className="mg-input mg-notes__input" rows={3} maxLength={500} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
          </label>
        </div>
      </details>

      {error && (
        <p className="mg-set-input__error" role="alert">
          {error}
        </p>
      )}
      <div className="mg-body-cta mg-invite-cta">
        {needGuest && <p className="mg-invite-form__why">{t('form.needGuest')}</p>}
        <Button block loading={pending} disabled={v.title.trim().length < 2 || !place || needGuest} onClick={save}>
          {t('form.create')}
        </Button>
      </div>

      <BottomSheet open={sheet === 'when'} onClose={() => setSheet(null)} title={t('form.when')} footer={<Button block onClick={() => setSheet(null)}>{t('form.done')}</Button>}>
        <div className="mg-invite-form__more">
          <label className="mg-activity-form__field">
            {t('form.date')}
            <input className="mg-input" type="date" min={today} max={maxDay} value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} />
          </label>
          <label className="mg-activity-form__field">
            {t('form.time')}
            <input className="mg-input" type="time" value={v.time} onChange={(e) => setV({ ...v, time: e.target.value })} />
          </label>
          <label className="mg-activity-form__field">
            {t('form.duration')}
            <input className="mg-input" type="number" inputMode="numeric" min={10} max={600} value={v.durationMin} onChange={(e) => setV({ ...v, durationMin: e.target.value })} />
          </label>
        </div>
      </BottomSheet>

      <BottomSheet open={sheet === 'where'} onClose={() => setSheet(null)} title={t('form.place')} footer={place ? <Button block onClick={() => setSheet(null)}>{t('form.usePlace')}</Button> : undefined}>
        <div className="mg-invite-form__more">
          <div className="mg-invite-search">
            <TextInput
              value={q}
              placeholder={t('form.placePlaceholder')}
              aria-label={t('form.placePlaceholder')}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  search();
                }
              }}
            />
            <Button variant="ghost" loading={searching} disabled={q.trim().length < 3} onClick={search}>
              {t('form.search')}
            </Button>
          </div>
          <p className="mg-social-join__hint">{t('form.placeHint')}</p>
          {found &&
            (found.length ? (
              <ul className="mg-invites__list mg-todo-group">
                {found.map((p) => {
                  const on = place?.name === p.name && place.lat === p.lat && place.lng === p.lng;
                  return (
                    <li key={`${p.lat},${p.lng},${p.name}`}>
                      <button type="button" className="mg-invite-form__place" aria-pressed={on} onClick={() => setPlace(p)}>
                        <span>{p.name}</span>
                        {on && <Check size={18} aria-hidden="true" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mg-notes__empty">{t('form.noPlaces')}</p>
            ))}
          {place && <InviteMap pins={[{ id: 'p', lat: place.lat, lng: place.lng, label: place.name, type: v.activityType }]} height={180} />}
        </div>
      </BottomSheet>

      <BottomSheet
        open={sheet === 'friends'}
        onClose={() => setSheet(null)}
        title={t('form.inviteFriends')}
        footer={<Button block onClick={() => setSheet(null)}>{invitees.length ? t('form.inviteN', { n: invitees.length }) : t('form.done')}</Button>}
      >
        <div className="mg-student-search">
          <Search size={18} className="mg-student-search__icon" aria-hidden="true" />
          <input type="search" className="mg-student-search__input" value={friendQ} onChange={(e) => setFriendQ(e.target.value)} placeholder={t('form.searchFriends')} aria-label={t('form.searchFriends')} />
        </div>
        <ul className="mg-invites__list mg-todo-group mg-invite-form__friends">
          {shownFriends.map((f) => (
            <li key={f.userId}>
              <label className="mg-invite-form__friend">
                <input type="checkbox" checked={invitees.includes(f.userId)} onChange={(e) => setInvitees(e.target.checked ? [...invitees, f.userId] : invitees.filter((x) => x !== f.userId))} />
                <span className="mg-friends__text">
                  <span className="mg-friends__name">{f.displayName}</span>
                  <span className="mg-friends__handle">@{f.handle}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
        {!shownFriends.length && <p className="mg-notes__empty">{t('form.noFriendsFound')}</p>}
      </BottomSheet>
    </div>
  );
}

/** Para procurar sem acentos nem maiúsculas. */
function foldText(s: string) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
