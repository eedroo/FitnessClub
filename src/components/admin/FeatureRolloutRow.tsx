'use client';

import { useState, useTransition } from 'react';
import type { FeatureRollout } from '@prisma/client';
import { setFeatureRollout } from '@/actions/admin';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { useAdminConfirm } from './AdminConfirm';

/** Estado global de uma funcionalidade: escondida, só premium, ou para todos. */
export function FeatureRolloutRow({
  featureKey,
  rollout,
  overrides,
  premiumLabel = 'Premium',
}: {
  featureKey: string;
  rollout: FeatureRollout;
  overrides: number;
  premiumLabel?: string; // o módulo coach usa «Beta» (só coaches beta e os alunos deles)
}) {
  const [value, setValue] = useState<FeatureRollout>(rollout);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [ask, askSheet] = useAdminConfirm();
  const LABEL = { HIDDEN: 'Escondida', PREMIUM: premiumLabel, ALL: 'Todos' } as const;
  return (
    <div className="mg-admin-row">
      <span className="mg-admin-row__key">
        {featureKey}{' '}
        <span className="mg-admin-row__hint">
          ({overrides} {overrides === 1 ? 'exceção' : 'exceções'})
        </span>
      </span>
      <SegmentedControl
        name={`rollout-${featureKey}`}
        legend={`Estado de ${featureKey}`}
        hideLegend
        value={value}
        onChange={(v) => {
          const prev = value;
          setValue(v);
          start(async () => {
            // R83: muda logo para toda a gente; pede sempre confirmação.
            const ok = await ask({
              title: `${featureKey}: ${LABEL[v]}?`,
              text: `Passa de «${LABEL[prev]}» para «${LABEL[v]}». Vale logo para toda a gente${overrides ? `, menos as ${overrides} ${overrides === 1 ? 'exceção' : 'exceções'}` : ''}.`,
              action: 'Mudar para todos',
            });
            if (!ok) return setValue(prev);
            const res = await setFeatureRollout(featureKey, v);
            if (!res.ok) {
              setValue(prev);
              setError(res.error);
            } else setError(null);
          });
        }}
        options={[
          { value: 'HIDDEN', label: 'Escondida' },
          { value: 'PREMIUM', label: premiumLabel },
          { value: 'ALL', label: 'Todos' },
        ]}
      />
      {(pending || error) && (
        <span className="mg-admin-row__hint" role="status">
          {pending ? 'A guardar…' : error}
        </span>
      )}
      {askSheet}
    </div>
  );
}
