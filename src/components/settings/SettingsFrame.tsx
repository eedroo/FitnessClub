'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { settingsAnchorTarget } from '@/lib/settings/rows';

/**
 * R81 — Definições: no telemóvel, a lista em `/settings` e cada página sozinha no seu endereço; no computador, a lista
 * à esquerda e a página aberta à direita. Em `/settings`, uma âncora antiga (`#coach`…) vai para a página nova.
 */
export function SettingsFrame({ list, children }: { list: ReactNode; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const home = pathname === '/settings';

  useEffect(() => {
    if (!home) return;
    const follow = () => {
      const target = settingsAnchorTarget(window.location.hash);
      if (target) router.replace(target);
    };
    follow();
    // Já na lista, só o `#` muda (link para `/settings#coach` a partir da própria página).
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, [home, router]);

  return (
    <div className={home ? 'mg-settings-frame mg-settings-frame--home' : 'mg-settings-frame'}>
      <div className="mg-settings-frame__list">{list}</div>
      <div className="mg-settings-frame__page">{children}</div>
    </div>
  );
}
