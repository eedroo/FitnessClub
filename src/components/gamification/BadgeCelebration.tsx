'use client';

import { useState } from 'react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { markBadgesSeen } from '@/actions/fitness';
import { badgeArt } from '@/lib/gamification/art';
import type { BadgeId } from '@/lib/gamification/badges';
import { CelebrationScreen } from './CelebrationScreen';

/**
 * Emblema novo (R79: ecrã inteiro): a arte em grande, o nome, como se ganhou e «Partilhar». Vários de uma vez passam
 * um a um («Seguinte, mais N»). Fechar marca-os como celebrados; «Partilhar» abre a publicação com o emblema. Nunca
 * a meio de um treino (as regras de quando aparece não mudam).
 */
export function BadgeCelebration({ badges }: { badges: { id: BadgeId; earnedOn: string }[] }) {
  const t = useTranslations('game');
  const pathname = usePathname();
  const [i, setI] = useState(0);
  const [done, setDone] = useState(false);
  const cur = badges[i];
  if (!cur) return null;
  const finish = () => {
    setDone(true);
    void markBadgesSeen(badges.map((b) => b.id)).catch(() => undefined);
  };
  const left = badges.length - i - 1;
  return (
    <CelebrationScreen
      open={pathname !== '/session' && !done}
      labelId="celebrate-title"
      step={i}
      kicker={t('celebrate.kicker')}
      art={<Image src={badgeArt(cur.id)} alt="" width={220} height={220} priority />}
      title={t(`badges.${cur.id}.name`)}
      texts={[t(`badges.${cur.id}.how`)]}
      share={{ href: `/feed/new?share=badge:${cur.id}`, label: t('celebrate.share'), onClick: finish }}
      secondary={left ? t('celebrate.next', { n: left }) : t('celebrate.close')}
      onSecondary={() => (left ? setI(i + 1) : finish())}
      onCancel={finish}
    />
  );
}
