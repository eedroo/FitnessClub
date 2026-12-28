'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { leaveGroup, removeMember } from '@/actions/groups';
import { leaveDeleted } from '@/lib/go-back';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Avatar } from '@/components/social/Avatar';

/**
 * R71 — «…» do grupo aberto. Dono: editar e tirar pessoas (folha com a lista, cada uma com confirmação). Outros
 * membros: sair do grupo, com confirmação. Quem não é membro não tem menu.
 */
export function GroupMenu({ groupId, owner, people }: { groupId: string; owner: boolean; people: { userId: string; displayName: string; handle: string; avatarUrl: string | null }[] }) {
  const t = useTranslations('groups');
  const router = useRouter();
  const [sheet, setSheet] = useState(false);
  const [list, setList] = useState(people);
  const [pending, start] = useTransition();
  const items = owner
    ? [
        { key: 'edit', label: t('edit'), href: `/groups/${groupId}/edit` },
        ...(people.length ? [{ key: 'people', label: t('removePeople'), onSelect: () => setSheet(true) }] : []),
      ]
    : [
        {
          key: 'leave',
          label: t('leave'),
          danger: true,
          onSelect: async () => {
            if (!window.confirm(t('leaveConfirm'))) return;
            await leaveGroup(groupId);
            leaveDeleted(router, `/groups/${groupId}`, '/groups');
            router.refresh();
          },
        },
      ];
  return (
    <>
      <ActionMenu label={t('menu')} items={items} />
      {owner && (
        <BottomSheet open={sheet} onClose={() => setSheet(false)} title={t('removePeople')}>
          <ul className="mg-friends__list mg-todo-group">
            {list.map((p) => (
              <li key={p.userId} className="mg-friends__row">
                <span className="mg-friends__who">
                  <Avatar name={p.displayName} url={p.avatarUrl} size={36} />
                  <span className="mg-friends__text">
                    <span className="mg-friends__name">{p.displayName}</span>
                    <span className="mg-friends__handle">@{p.handle}</span>
                  </span>
                </span>
                <button
                  type="button"
                  className="mg-btn mg-btn--ghost mg-friends__btn"
                  disabled={pending}
                  aria-label={t('removeAria', { name: p.displayName })}
                  onClick={() =>
                    start(async () => {
                      if (!window.confirm(t('removeConfirmName', { name: p.displayName }))) return;
                      const res = await removeMember(groupId, p.userId);
                      if (res.ok) {
                        setList((l) => l.filter((x) => x.userId !== p.userId));
                        router.refresh();
                      }
                    })
                  }
                >
                  {t('remove')}
                </button>
              </li>
            ))}
          </ul>
          {!list.length && <p className="mg-notes__empty">{t('nobodyElse')}</p>}
        </BottomSheet>
      )}
    </>
  );
}
