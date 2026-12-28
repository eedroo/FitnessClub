'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

/**
 * R70 — Folha que sobe de baixo (`dialog.mg-body-sheet` com `showModal()`): título, fechar (44 px), Escape fecha e o
 * resto da página fica inerte enquanto está aberta (o foco não sai). Controlada por `open`/`onClose`; `footer` fica
 * fixo em baixo (o botão de confirmar).
 */
export function BottomSheet({ open, onClose, title, children, footer, className }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; className?: string }) {
  const t = useTranslations('common');
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={className ? `mg-body-sheet ${className}` : 'mg-body-sheet'} aria-labelledby={id} onClose={(e) => e.target === e.currentTarget && onClose()} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="mg-sheet-head">
        <h2 id={id} className="mg-body-sheet__title">
          {title}
        </h2>
        <button type="button" className="mg-sheet-head__close" aria-label={t('close')} onClick={onClose}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {open && children}
      {open && footer && <div className="mg-bottom-sheet__footer">{footer}</div>}
    </dialog>
  );
}
