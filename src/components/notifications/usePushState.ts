'use client';

import { useCallback, useEffect, useState } from 'react';
import { currentSubscription, detectPushSupport, subscribePush } from '@/lib/push/client';

/** R81 — Estado dos avisos neste dispositivo: ligados, desligados, bloqueados, iPhone sem a app instalada, sem suporte. */
export type DevicePushState = 'loading' | 'on' | 'off' | 'denied' | 'ios' | 'unsupported';

export function usePushState() {
  const [state, setState] = useState<DevicePushState>('loading');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const support = detectPushSupport();
    if (support === 'ios-needs-install') return setState('ios');
    if (support === 'denied') return setState('denied');
    if (support !== 'supported') return setState('unsupported');
    void currentSubscription()
      .then((sub) => !cancelled && setState(sub ? 'on' : 'off'))
      .catch(() => !cancelled && setState('off'));
    return () => {
      cancelled = true;
    };
  }, []);

  /** Pede a permissão (só depois do toque) e subscreve; devolve se ficou ligado. */
  const enable = useCallback(async () => {
    setBusy(true);
    const ok = await subscribePush();
    setBusy(false);
    if (ok) setState('on');
    else if (typeof Notification !== 'undefined' && Notification.permission === 'denied') setState('denied');
    return ok;
  }, []);

  return { state, busy, enable };
}
