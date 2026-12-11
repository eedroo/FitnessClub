'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { updateFitnessPrefs } from '@/actions/fitness';
import { CheckChip } from '@/components/ui/CheckChip';

/** Definições › Coach: silenciar o «Lembrar de treinar» do coach. */
export function CoachReminderMute({ initial }: { initial: boolean }) {
  const t = useTranslations('coach.remind');
  const [muted, setMuted] = useState(initial);
  const [, start] = useTransition();
  return (
    <CheckChip
      icon="bell"
      label={t('mute')}
      checked={muted}
      onCheckedChange={(v) => {
        setMuted(v);
        start(async () => void (await updateFitnessPrefs({ muteCoachReminders: v })));
      }}
    />
  );
}
