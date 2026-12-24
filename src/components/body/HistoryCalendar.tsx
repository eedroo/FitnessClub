'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { DateISO } from '@/lib/dates';
import { TrainingCalendar } from './TrainingCalendar';

/** R53 — «Calendário» no cartão do mês de Sessões: abre o calendário de treinos que já existe (o mesmo do Hoje). */
export function HistoryCalendar({ today, trained }: { today: DateISO; trained: DateISO[] }) {
  const t = useTranslations('fitness.day');
  const tl = useTranslations('fitness.timeline');
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="mg-history__calendar" aria-label={t('calendar')} onClick={() => setOpen(true)}>
        {tl('calendar')}
      </button>
      <TrainingCalendar open={open} onClose={() => setOpen(false)} today={today} trained={trained} />
    </>
  );
}
