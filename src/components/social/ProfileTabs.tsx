'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';

export type ProfileTab = 'evolution' | 'about' | 'posts' | 'team' | 'achievements';

/** Separadores antigos (`?tab=body|badges|strength`) e `#evolucao` continuam a abrir o sítio certo. */
const LEGACY: Record<string, ProfileTab> = { body: 'evolution', evolucao: 'evolution', badges: 'achievements', strength: 'achievements' };

/**
 * Separadores do perfil (R48). No Eu: Evolução (peso, fotos, mapa muscular) · Conquistas (com a Força) · Publicações.
 * Noutra pessoa: Publicações · Conquistas; num coach verificado, também Sobre e Equipa (para quem as pode ver).
 * Abre em `initial` (se existir) ou no primeiro; o conteúdo vem do servidor.
 */
export function ProfileTabs({ panels, initial }: { panels: Partial<Record<ProfileTab, ReactNode>>; initial?: string }) {
  const t = useTranslations('social.profileTabs');
  // A ordem é a das chaves recebidas (Eu: Evolução · Conquistas · Publicações; outros: Sobre · Publicações · Equipa · Conquistas).
  const keys = (Object.keys(panels) as ProfileTab[]).filter((k) => panels[k] !== undefined);
  const want = initial ? LEGACY[initial] ?? initial : undefined;
  const [tab, setTab] = useState<ProfileTab>(keys.find((k) => k === want) ?? keys[0] ?? 'posts');
  // `/corpo#evolucao` (ex.: depois de pesar): abre a Evolução.
  useEffect(() => {
    const h = window.location.hash.slice(1);
    if (LEGACY[h] && keys.includes(LEGACY[h]!)) setTab(LEGACY[h]!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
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
