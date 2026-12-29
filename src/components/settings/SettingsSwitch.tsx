'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { CheckChip } from '@/components/ui/CheckChip';
import type { MagicIconName } from '@/lib/icons';
import { updateFitnessPrefs } from '@/actions/fitness';
import { setInRanking, setShareLevels } from '@/actions/social';
import { setWeeklyInsights } from '@/actions/ai';
import { saveOptimistic, type SaveResult } from '@/lib/settings/optimistic';

/** Cada interruptor das Definições e o campo que já existe por trás (nenhum campo novo). */
export type SettingsSwitchKind = 'restAlert' | 'keepAwake' | 'friendWorkouts' | 'coachReminders' | 'inRanking' | 'shareLevels' | 'aiWeekly';

const SAVE: Record<SettingsSwitchKind, (on: boolean) => Promise<SaveResult>> = {
  restAlert: (on) => updateFitnessPrefs({ restAlert: on }),
  keepAwake: (on) => updateFitnessPrefs({ keepAwake: on }),
  friendWorkouts: (on) => updateFitnessPrefs({ notifyFriendWorkouts: on }),
  // A linha diz «O coach lembra-te de treinar»: ligado = não silenciado.
  coachReminders: (on) => updateFitnessPrefs({ muteCoachReminders: !on }),
  inRanking: (on) => setInRanking(on),
  shareLevels: (on) => setShareLevels(on),
  aiWeekly: (on) => setWeeklyInsights(on),
};

/**
 * R81 — Interruptor que guarda logo. Se falhar (erro ou sem rede), volta ao valor anterior e diz porquê por baixo.
 */
export function SettingsSwitch({ kind, icon, label, hint, initial }: { kind: SettingsSwitchKind; icon: MagicIconName; label: string; hint?: string; initial: boolean }) {
  const t = useTranslations();
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  return (
    <div className="mg-set-switch">
      <CheckChip
        icon={icon}
        label={label}
        hint={hint}
        checked={on}
        onCheckedChange={(v) =>
          start(async () => {
            setError(null);
            const err = await saveOptimistic(v, on, setOn, SAVE[kind]);
            if (err) setError(t(err));
            else router.refresh();
          })
        }
      />
      {error && (
        <p className="mg-form__status mg-form__status--error mg-set-switch__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
