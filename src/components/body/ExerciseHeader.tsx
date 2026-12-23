'use client';

import { useTranslations } from 'next-intl';
import Link from '@/components/ui/Link';
import { StrengthTier } from '@/components/gamification/StrengthTier';
import type { StrengthTier as Tier } from '@/lib/gamification/strength';
import { ExerciseThumb } from './ExerciseThumb';

/** O exercício em curso: foto (abre o exercício), nome, «Série 2 de 3» e a medalha de força (sem medalha, espaço vazio). */
export function ExerciseHeader({ id, name, thumb, setNo, totalSets, tier }: { id: string; name: string; thumb: string | null; setNo: number; totalSets: number | null; tier: Tier | null }) {
  const t = useTranslations('fitness.guided');
  return (
    <header className="mg-ex-header">
      <Link href={`/exercises/${encodeURIComponent(id)}`} className="mg-ex-header__thumb-link" aria-label={t('openExercise', { name })}>
        <ExerciseThumb src={thumb} className="mg-ex-header__thumb" />
      </Link>
      <div className="mg-ex-header__text">
        <h1 className="mg-ex-header__name">{name}</h1>
        <p className="mg-ex-header__set mg-num">{totalSets && setNo <= totalSets ? t('setOf', { n: setNo, total: totalSets }) : t('set', { n: setNo })}</p>
      </div>
      <span className="mg-ex-header__medal">
        <StrengthTier tier={tier} large />
      </span>
    </header>
  );
}
