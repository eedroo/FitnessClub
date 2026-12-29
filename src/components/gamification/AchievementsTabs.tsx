'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { SegmentedControl } from '@/components/ui/SegmentedControl';

export type AchievementsView = 'badges' | 'strength' | 'ranking';

/** R79 — Emblemas, Força e Ranking (`?view=`). Troca com `router.replace`: não entra no histórico do ‹. */
export function AchievementsTabs({ view }: { view: AchievementsView }) {
  const t = useTranslations('game.ach');
  const router = useRouter();
  const [cur, setCur] = useState(view);
  useEffect(() => setCur(view), [view]);
  return (
    <SegmentedControl<AchievementsView>
      name="achievements-view"
      legend={t('parts')}
      hideLegend
      className="mg-ach-tabs"
      value={cur}
      options={[
        { value: 'badges', label: t('badges') },
        { value: 'strength', label: t('strength') },
        { value: 'ranking', label: t('ranking') },
      ]}
      onChange={(v) => {
        setCur(v);
        router.replace(`/achievements?view=${v}`, { scroll: false });
      }}
    />
  );
}
