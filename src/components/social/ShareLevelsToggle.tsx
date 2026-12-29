'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { setShareLevels } from '@/actions/social';
import { CheckChip } from '@/components/ui/CheckChip';

/**
 * Mostrar os níveis de força no perfil público (desligado por defeito). R79: o mesmo no Eu e nas Conquistas, com a
 * frase por baixo (desligado: «Só tu vês»; ligado: o que quem visita vê).
 */
export function ShareLevelsToggle({ initial }: { initial: boolean }) {
  const t = useTranslations('social.edit');
  const [on, setOn] = useState(initial);
  const [, start] = useTransition();
  return (
    <div className="mg-share-levels">
      <CheckChip
      icon="trophy"
      label={t('shareLevels')}
      checked={on}
      onCheckedChange={(v) => {
        setOn(v);
        start(async () => void (await setShareLevels(v)));
      }}
      />
      <p className="mg-notes__empty" aria-live="polite">
        {on ? t('shareLevelsHint') : t('shareLevelsOff')}
      </p>
    </div>
  );
}
