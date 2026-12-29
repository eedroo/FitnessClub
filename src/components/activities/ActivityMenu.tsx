'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { deleteActivity } from '@/actions/activities';
import { leaveDeleted } from '@/lib/go-back';
import { ActionMenu } from '@/components/ui/ActionMenu';

/** R78 — «…» da atividade aberta: editar, partilhar no Feed e apagar (com a confirmação de sempre). */
export function ActivityMenu({ id }: { id: string }) {
  const t = useTranslations('activities');
  const router = useRouter();
  const [, start] = useTransition();
  return (
    <ActionMenu
      label={t('menu')}
      items={[
        { key: 'edit', label: t('editAction'), href: `/activities/${id}?edit=1` },
        { key: 'share', label: t('share'), href: `/feed/new?share=activity:${id}` },
        {
          key: 'delete',
          label: t('deleteAction'),
          hint: t('deleteHint'),
          danger: true,
          onSelect: () =>
            start(async () => {
              if (!window.confirm(t('deleteConfirm'))) return;
              await deleteActivity(id);
              leaveDeleted(router, `/activities/${id}`, '/sessions');
            }),
        },
      ]}
    />
  );
}
