'use client';

import { useTranslations } from 'next-intl';
import Link from '@/components/ui/Link';
import { StrengthTier } from '@/components/gamification/StrengthTier';
import type { StrengthTier as Tier } from '@/lib/gamification/strength';
import { ExerciseThumb } from './ExerciseThumb';

/** Meta do plano para cada série: «8–12 reps», «10 reps» ou «30 s»; sem meta, nada. */
export function targetKey(target: ExerciseTarget): { key: 'targetRange' | 'targetReps' | 'targetSec'; values: Record<string, number> } | null {
  const { repsMin: min, repsMax: max, sec } = target;
  if (min != null && max != null && max > min) return { key: 'targetRange', values: { min, max } };
  if (min != null || max != null) return { key: 'targetReps', values: { n: (min ?? max)! } };
  if (sec != null) return { key: 'targetSec', values: { n: sec } };
  return null;
}

export interface ExerciseTarget {
  repsMin: number | null;
  repsMax: number | null;
  sec: number | null;
}

/**
 * O exercício em curso: foto e nome (os dois abrem o exercício), «Série 2 de 3 · Meta: 8–12 reps» e a medalha de força
 * (sem medalha, espaço vazio).
 */
export function ExerciseHeader({
  id,
  name,
  thumb,
  setNo,
  totalSets,
  tier,
  target,
}: {
  id: string;
  name: string;
  thumb: string | null;
  setNo: number;
  totalSets: number | null;
  tier: Tier | null;
  target?: ExerciseTarget;
}) {
  const t = useTranslations('fitness.guided');
  const href = `/exercises/${encodeURIComponent(id)}`;
  const goal = target ? targetKey(target) : null;
  return (
    <header className="mg-ex-header">
      {/* A foto e o nome levam ao mesmo sítio: só o nome entra no Tab e no leitor de ecrã. */}
      <Link href={href} className="mg-ex-header__thumb-link" tabIndex={-1} aria-hidden="true">
        <ExerciseThumb src={thumb} className="mg-ex-header__thumb" />
      </Link>
      <div className="mg-ex-header__text">
        <h1 className="mg-ex-header__name">
          <Link href={href} className="mg-ex-header__name-link" aria-label={t('openExercise', { name })}>
            {name}
          </Link>
        </h1>
        <p className="mg-ex-header__set mg-num">
          {totalSets && setNo <= totalSets ? t('setOf', { n: setNo, total: totalSets }) : t('set', { n: setNo })}
          {goal && (
            <>
              {' · '}
              <span className="mg-ex-header__goal">{t(goal.key, goal.values)}</span>
            </>
          )}
        </p>
      </div>
      <span className="mg-ex-header__medal">
        <StrengthTier tier={tier} large />
      </span>
    </header>
  );
}
