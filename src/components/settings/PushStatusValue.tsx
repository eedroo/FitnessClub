'use client';

import { useTranslations } from 'next-intl';
import { usePushState } from '@/components/notifications/usePushState';

/** R81 — O valor da linha «Notificações» na lista: o mesmo estado que a página mostra em cima. */
export function PushStatusValue() {
  const t = useTranslations('settings.device');
  const { state } = usePushState();
  if (state === 'loading') return null;
  return <>{t(`short.${state}`)}</>;
}
