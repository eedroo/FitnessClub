'use client';

import { useState, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { BottomSheet } from '@/components/ui/BottomSheet';

/**
 * R83 — Uma linha do admin (como as das Definições) que abre uma folha com o conteúdo: o formulário de antes, sem
 * mudanças. O ícone vem já desenhado do servidor (`icon={<Flag />}`), porque um componente não passa para o cliente.
 */
export function AdminSheetRow({
  icon,
  label,
  hint,
  value,
  title,
  danger = false,
  children,
}: {
  icon?: ReactNode;
  label: ReactNode;
  hint?: ReactNode;
  value?: ReactNode;
  title: string;
  danger?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={danger ? 'mg-set-row mg-set-row--danger' : 'mg-set-row'} onClick={() => setOpen(true)} aria-haspopup="dialog">
        {icon && (
          <span className="mg-set-row__icon" aria-hidden="true">
            {icon}
          </span>
        )}
        <span className="mg-set-row__text">
          <span className="mg-set-row__label">{label}</span>
          {hint && <span className="mg-set-row__hint">{hint}</span>}
        </span>
        {value !== undefined && value !== null && value !== '' && <span className="mg-set-row__value">{value}</span>}
        <ChevronRight className="mg-set-row__chevron" size={18} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <BottomSheet open={open} onClose={() => setOpen(false)} title={title} className="mg-admin-sheet">
        <div className="mg-admin-sheet__body">{children}</div>
      </BottomSheet>
    </>
  );
}

/** Um botão redondo do cabeçalho (o «+» dos coaches, o «…» da ficha) que abre uma folha. */
export function AdminSheetButton({ icon, label, title, children }: { icon: ReactNode; label: string; title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="mg-body-header__icon mg-admin-round" aria-label={label} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {icon}
      </button>
      <BottomSheet open={open} onClose={() => setOpen(false)} title={title} className="mg-admin-sheet">
        <div className="mg-admin-sheet__body">{children}</div>
      </BottomSheet>
    </>
  );
}
