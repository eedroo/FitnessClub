'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import Link from '@/components/ui/Link';
import { MoreHorizontal } from 'lucide-react';

export interface ActionMenuItem {
  key: string;
  label: string;
  /** Leva a outra página (ou ao mesmo endereço com outro parâmetro). */
  href?: string;
  onSelect?: () => void;
  danger?: boolean;
  /** R63: visível mas sem efeito, com o motivo por baixo (ex.: sem quota de IA). */
  disabled?: boolean;
  hint?: string;
}

/**
 * R52 — Menu «…»: botão de 44 × 44 px com nome acessível, lista de ações por baixo. Abre com Enter/Espaço/seta,
 * as setas percorrem, Home/End vão ao início/fim, Escape fecha e devolve o foco ao botão; fecha também ao tocar fora
 * ou ao sair com Tab. Sem ações, não se desenha (quem chama decide com `programActions`/`itemActions`).
 */
export function ActionMenu({ label, items, variant = 'header', icon }: { label: string; items: ActionMenuItem[]; variant?: 'header' | 'row'; icon?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();

  const entries = () => [...(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
  const focusAt = (i: number) => {
    const list = entries();
    list[(i + list.length) % list.length]?.focus();
  };
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  if (!items.length) return null;

  const onMenuKey = (e: React.KeyboardEvent) => {
    const list = entries();
    const at = list.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      focusAt(at + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      focusAt(at - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      focusAt(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      focusAt(list.length - 1);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={root} className={`mg-action-menu mg-action-menu--${variant}`}>
      <button
        ref={trigger}
        type="button"
        className="mg-action-menu__trigger"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault();
            setOpen(true);
          } else if (e.key === 'Escape' && open) {
            e.preventDefault();
            close();
          }
        }}
      >
        {icon ?? <MoreHorizontal size={22} strokeWidth={2} aria-hidden="true" />}
      </button>
      {open && (
        <ul id={id} className="mg-action-menu__list" role="menu" aria-label={label} onKeyDown={onMenuKey}>
          {items.map((it) => (
            <li key={it.key} role="none">
              {it.href ? (
                <Link href={it.href} role="menuitem" tabIndex={-1} className={`mg-action-menu__item${it.danger ? ' mg-action-menu__item--danger' : ''}`} onClick={() => setOpen(false)} scroll={false}>
                  {it.label}
                </Link>
              ) : (
                <button
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  aria-disabled={it.disabled || undefined}
                  className={`mg-action-menu__item${it.danger ? ' mg-action-menu__item--danger' : ''}${it.disabled ? ' mg-action-menu__item--disabled' : ''}`}
                  onClick={() => {
                    if (it.disabled) return;
                    close();
                    it.onSelect?.();
                  }}
                >
                  {it.label}
                  {it.hint && <span className="mg-action-menu__hint">{it.hint}</span>}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
