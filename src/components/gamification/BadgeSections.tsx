'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { intlLocale, isAppLocale } from '@/i18n/locales';
import { Share2 } from 'lucide-react';
import type { BadgeId } from '@/lib/gamification/badges';
import { badgeArt } from '@/lib/gamification/art';
import { BottomSheet } from '@/components/ui/BottomSheet';
import Link from '@/components/ui/Link';

export interface BadgeItem {
  id: BadgeId;
  /** Ganho: a data já escrita. */
  earned: string | null;
  value: number;
  target: number;
}

/**
 * R79 — Emblemas em duas listas: «Ganhos» (do mais recente, com a data) e «A seguir» (do mais perto, com «758 de
 * 1000»). Tocar abre a folha do emblema: arte em grande e como se ganha; ganho, a data e «Partilhar»; por ganhar, o
 * progresso e o que falta.
 */
export function BadgeSections({ earned, next, total }: { earned: BadgeItem[]; next: BadgeItem[]; total: number }) {
  const t = useTranslations('game');
  const tn = useTranslations();
  const [open, setOpen] = useState<BadgeItem | null>(null);
  const raw = useLocale();
  const nf = new Intl.NumberFormat(intlLocale(isAppLocale(raw) ? raw : 'pt-PT'));
  const num = (n: number) => nf.format(n);
  const grid = (list: BadgeItem[]) => (
    <ul className="mg-ach-badges">
      {list.map((b) => (
        <li key={b.id}>
          <button type="button" className={b.earned ? 'mg-ach-badge mg-ach-badge--earned' : 'mg-ach-badge'} onClick={() => setOpen(b)}>
            <Image className="mg-ach-badge__art" src={badgeArt(b.id)} alt="" width={76} height={76} />
            <span className="mg-ach-badge__name">{t(`badges.${b.id}.name`)}</span>
            <span className="mg-ach-badge__meta">{b.earned ?? t('ach.of', { value: num(b.value), target: num(b.target) })}</span>
          </button>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <section className="mg-ach-card" aria-labelledby="mg-ach-earned">
        <div className="mg-ach-card__head">
          <h2 id="mg-ach-earned" className="mg-ach-card__title">
            {t('ach.earned')}
          </h2>
          <span className="mg-ach-card__count">{t('ach.of', { value: earned.length, target: total })}</span>
        </div>
        {earned.length ? grid(earned) : <p className="mg-notes__empty">{t('ach.noneEarned')}</p>}
      </section>
      {next.length > 0 && (
        <section className="mg-ach-card" aria-labelledby="mg-ach-next">
          <h2 id="mg-ach-next" className="mg-ach-card__title">
            {t('ach.next')}
          </h2>
          {grid(next)}
        </section>
      )}
      <BottomSheet open={!!open} onClose={() => setOpen(null)} title={open ? t(`badges.${open.id}.name`) : ''} className="mg-badge-sheet">
        {open && (
          <div className="mg-badge-sheet__body">
            <Image className={open.earned ? 'mg-badge-sheet__art' : 'mg-badge-sheet__art mg-badge-sheet__art--locked'} src={badgeArt(open.id)} alt="" width={180} height={180} />
            {open.earned ? (
              <>
                <p className="mg-badge-sheet__how">{t(`badges.${open.id}.how`)}</p>
                <p className="mg-badge-sheet__date">{t('ach.earnedOn', { date: open.earned })}</p>
                <Link href={`/feed/new?share=badge:${open.id}`} className="mg-btn mg-btn--primary mg-btn--block">
                  <Share2 size={18} aria-hidden="true" /> {tn('social.share.short')}
                </Link>
              </>
            ) : (
              <>
                <p className="mg-badge-sheet__value">
                  {num(open.value)} <small>{t('ach.ofTarget', { target: num(open.target) })}</small>
                </p>
                <span className="mg-badges__bar mg-badge-sheet__bar" role="progressbar" aria-label={t(`badges.${open.id}.name`)} aria-valuemin={0} aria-valuemax={open.target} aria-valuenow={open.value}>
                  <span className="mg-badges__fill" style={{ width: `${Math.round((open.value / open.target) * 100)}%` }} />
                </span>
                <p className="mg-badge-sheet__how">{t('ach.howLeft', { how: t(`badges.${open.id}.how`), left: num(Math.max(0, open.target - open.value)) })}</p>
              </>
            )}
          </div>
        )}
      </BottomSheet>
    </>
  );
}
