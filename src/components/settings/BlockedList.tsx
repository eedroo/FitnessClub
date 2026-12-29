'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { blockUser } from '@/actions/social';
import { Avatar } from '@/components/social/Avatar';

export interface BlockedPerson {
  id: string;
  name: string;
  handle: string | null;
  avatarUrl: string | null;
}

/** R82 — Pessoas bloqueadas, com «Desbloquear». Sai logo da lista; se falhar, volta e diz porquê. */
export function BlockedList({ initial }: { initial: BlockedPerson[] }) {
  const t = useTranslations();
  const router = useRouter();
  const [people, setPeople] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();

  if (people.length === 0) return <p className="mg-set-blocked__empty">{t('settings.privacy.blockedNone')}</p>;
  return (
    <>
      <ul className="mg-set-blocked">
        {people.map((p) => (
          <li key={p.id} className="mg-set-blocked__row">
            <Avatar name={p.name} url={p.avatarUrl} size={36} />
            <span className="mg-set-blocked__text">
              <span className="mg-set-blocked__name">{p.name}</span>
              {p.handle && <span className="mg-set-blocked__handle">@{p.handle}</span>}
            </span>
            <button
              type="button"
              className="mg-btn mg-btn--ghost mg-set-blocked__btn"
              disabled={busy === p.id}
              aria-label={t('settings.privacy.unblockName', { name: p.name })}
              onClick={() =>
                start(async () => {
                  setError(null);
                  setBusy(p.id);
                  const prev = people;
                  setPeople((list) => list.filter((x) => x.id !== p.id));
                  try {
                    const res = await blockUser(p.id, false);
                    if (!res.ok) throw new Error(res.error);
                    router.refresh();
                  } catch (e) {
                    setPeople(prev);
                    const key = e instanceof Error && e.message.includes('.') ? e.message : navigator.onLine === false ? 'settings.list.saveOffline' : 'common.errors.generic';
                    setError(t(key));
                  } finally {
                    setBusy(null);
                  }
                })
              }
            >
              {t('settings.privacy.unblock')}
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <p className="mg-form__status mg-form__status--error mg-set-switch__error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
