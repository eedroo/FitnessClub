import type { LucideIcon } from 'lucide-react';
import { ChevronDown } from 'lucide-react';

/**
 * Um bloco da ficha do aluno (separador Resumo): cartão com ícone, título, uma linha de estado à direita e o conteúdo.
 * Com `fold`, o cartão abre e fecha (fechado por defeito, a não ser com `open`), para o que se usa menos.
 */
export function StudentCard({
  id,
  icon: Icon,
  title,
  meta,
  tone,
  fold = false,
  open = false,
  children,
}: {
  /** Âncora (ex.: `forms`, para «Pedir › Formulário»). */
  id?: string;
  icon: LucideIcon;
  title: string;
  /** Estado curto à direita do título (ex.: «À espera»). */
  meta?: string | null;
  tone?: 'ok' | 'wait' | 'alert';
  fold?: boolean;
  open?: boolean;
  children: React.ReactNode;
}) {
  const head = (
    <>
      <span className="mg-student-card__icon" aria-hidden="true">
        <Icon size={18} />
      </span>
      <span className="mg-student-card__title">{title}</span>
      {meta && <span className={`mg-student-card__meta${tone ? ` mg-student-card__meta--${tone}` : ''}`}>{meta}</span>}
      {fold && <ChevronDown size={18} className="mg-student-card__chevron" aria-hidden="true" />}
    </>
  );
  if (fold) {
    return (
      <details id={id} className="mg-student-card mg-student-card--fold" open={open}>
        <summary className="mg-student-card__head">{head}</summary>
        <div className="mg-student-card__body">{children}</div>
      </details>
    );
  }
  return (
    <section id={id} className="mg-student-card">
      <h2 className="mg-student-card__head">{head}</h2>
      <div className="mg-student-card__body">{children}</div>
    </section>
  );
}
