'use client';

import { useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';

export type ProfileTab = 'body' | 'photos' | 'posts' | 'badges' | 'strength';

/**
 * Separadores do perfil, logo a seguir ao cabeçalho: Corpo e Evolução (só no "Eu") · Publicações · Conquistas · Força.
 * Abre em `initial` (se existir) ou no primeiro; o conteúdo vem do servidor.
 */
export function ProfileTabs({ panels, initial }: { panels: Partial<Record<ProfileTab, ReactNode>>; initial?: string }) {
  const t = useTranslations('social.profileTabs');
  const keys = (['body', 'photos', 'posts', 'badges', 'strength'] as const).filter((k) => panels[k] !== undefined);
  const [tab, setTab] = useState<ProfileTab>(keys.find((k) => k === initial) ?? keys[0] ?? 'posts');
  return (
    <>
      <div className="mg-ex-tabs mg-profile-tabs" role="tablist" aria-label={t('label')}>
        {keys.map((k) => (
          <button
            key={k}
            id={`profile-tab-${k}`}
            type="button"
            role="tab"
            aria-selected={tab === k}
            aria-controls={`profile-panel-${k}`}
            className="mg-ex-tabs__tab"
            onClick={() => setTab(k)}
          >
            {t(k)}
          </button>
        ))}
      </div>
      {keys.map((k) => (
        <div key={k} id={`profile-panel-${k}`} role="tabpanel" aria-labelledby={`profile-tab-${k}`} className="mg-profile-tabs__panel" hidden={tab !== k}>
          {panels[k]}
        </div>
      ))}
    </>
  );
}
