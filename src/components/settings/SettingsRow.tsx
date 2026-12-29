import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ChevronRight } from 'lucide-react';
import Link from '@/components/ui/Link';

/** O miolo de uma linha das Definições (ícone, nome, nota e valor à direita); serve também dentro de outros links. */
export function SettingsRowBody({ icon: Icon, label, hint, value, chevron = true }: { icon?: LucideIcon; label: ReactNode; hint?: ReactNode; value?: ReactNode; chevron?: boolean }) {
  return (
    <>
      {Icon && (
        <span className="mg-set-row__icon" aria-hidden="true">
          <Icon size={18} strokeWidth={1.75} />
        </span>
      )}
      <span className="mg-set-row__text">
        <span className="mg-set-row__label">{label}</span>
        {hint && <span className="mg-set-row__hint">{hint}</span>}
      </span>
      {value !== undefined && value !== null && value !== '' && <span className="mg-set-row__value">{value}</span>}
      {chevron && <ChevronRight className="mg-set-row__chevron" size={18} strokeWidth={1.75} aria-hidden="true" />}
    </>
  );
}

/** R81 — Linha das Definições que abre uma página: nome à esquerda, valor atual à direita e ›. */
export function SettingsRow({
  href,
  icon,
  label,
  hint,
  value,
  danger = false,
}: {
  href: string;
  icon?: LucideIcon;
  label: ReactNode;
  hint?: ReactNode;
  value?: ReactNode;
  danger?: boolean;
}) {
  return (
    <Link href={href} className={danger ? 'mg-set-row mg-set-row--danger' : 'mg-set-row'}>
      <SettingsRowBody icon={icon} label={label} hint={hint} value={value} />
    </Link>
  );
}

/** Grupo de linhas com título pequeno por cima (Treino, App, Privacidade, Ajuda). */
export function SettingsGroup({ title, children, id }: { title?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section className="mg-set-group" aria-labelledby={title && id ? `${id}-title` : undefined} id={id}>
      {title && (
        <h2 className="mg-set-group__title" id={id ? `${id}-title` : undefined}>
          {title}
        </h2>
      )}
      <div className="mg-set-group__card">{children}</div>
    </section>
  );
}
