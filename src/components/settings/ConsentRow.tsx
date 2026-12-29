'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { HeartPulse, Sparkles } from 'lucide-react';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { SettingsRowBody } from './SettingsRow';

const ICONS = { health: HeartPulse, ai: Sparkles } as const;

/**
 * R82 — Um consentimento na lista (Dado / Não dado) que abre o texto completo numa folha, com a data e «Retirar» ou
 * «Dar». `/settings/data#health` e `#ai` abrem logo a folha certa.
 */
export function ConsentRow({ id, label, value, title, children }: { id: 'health' | 'ai'; label: string; value: string; title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (window.location.hash === `#${id}`) setOpen(true);
  }, [id]);
  return (
    <>
      <button type="button" id={id} className="mg-set-row" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <SettingsRowBody icon={ICONS[id]} label={label} value={value} />
      </button>
      <BottomSheet open={open} onClose={() => setOpen(false)} title={title} className="mg-set-consent">
        <div className="mg-set-consent__body">{children}</div>
      </BottomSheet>
    </>
  );
}
