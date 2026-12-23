'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { setShowInTeam } from '@/actions/coach';

/** R48 — «Aparecer na equipa» (só o aluno com vínculo ativo; desligado por defeito). */
export function TeamToggle({ linkId, initial }: { linkId: string; initial: boolean }) {
  const t = useTranslations('coach.profile');
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <label className="mg-switch-row mg-profile-card">
      <span className="mg-switch-row__text">
        <span className="mg-switch-row__label">{t('teamShow')}</span>
        <span className="mg-switch-row__hint">{t('teamShowHint')}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        className="mg-switch"
        checked={on}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.checked;
          setOn(next);
          start(async () => {
            const res = await setShowInTeam(linkId, next);
            if (!res.ok) setOn(!next);
            router.refresh();
          });
        }}
      />
    </label>
  );
}
