'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { markCheersSeen } from '@/actions/social';
import { MagicIcon } from '@/components/ui/MagicIcon';
import { CelebrationScreen } from './CelebrationScreen';

/**
 * Parabéns recebidos, no mesmo ecrã inteiro do emblema novo (R79): quem mandou, quantos e o XP ganho. Aparece uma
 * vez (fechar marca-os como vistos); nunca a meio de um treino, na retrospectiva nem na página de dar os parabéns.
 */
export function CheerCelebration({ cheers }: { cheers: { names: string[]; count: number; xp: number } }) {
  const t = useTranslations('social.cheer.received');
  const pathname = usePathname();
  const [done, setDone] = useState(false);
  const finish = () => {
    setDone(true);
    void markCheersSeen().catch(() => undefined);
  };
  const [first = '', ...rest] = cheers.names;
  return (
    <CelebrationScreen
      open={pathname !== '/session' && !pathname.startsWith('/insights') && !pathname.startsWith('/cheer') && !done}
      labelId="cheer-received-title"
      kicker={t('kicker')}
      art={<MagicIcon name="heart" size="xl" decorative />}
      title={rest.length ? t('titleMany', { name: first, n: rest.length }) : t('title', { name: first })}
      texts={[t('text', { xp: cheers.xp })]}
      secondary={t('close')}
      onSecondary={finish}
      onCancel={finish}
    />
  );
}
