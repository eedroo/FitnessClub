'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import Link from '@/components/ui/Link';
import { Button } from '@/components/ui/Button';

const CONFETTI = 26;

/**
 * R79 — Ecrã inteiro de celebração (emblema novo, vitória no ranking, parabéns recebidos): confetes prata e azul só
 * na faixa de cima (nunca por cima do texto; parados com movimento reduzido), a arte em grande, o título, o texto e
 * as ações. `open` abre-o como diálogo modal (foco preso, Esc fecha com `onCancel`). `step` muda a chave dos confetes
 * a cada emblema.
 */
export function CelebrationScreen({
  open,
  labelId,
  kicker,
  art,
  title,
  texts,
  share,
  secondary,
  onSecondary,
  onCancel,
  step = 0,
}: {
  open: boolean;
  labelId: string;
  kicker: string;
  art: ReactNode;
  title: string;
  texts: string[];
  share?: { href: string; label: string; onClick: () => void };
  secondary: string;
  onSecondary: () => void;
  onCancel: () => void;
  step?: number;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="mg-celebrate"
      aria-labelledby={labelId}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
    >
      <div className="mg-celebrate__confetti" aria-hidden="true">
        {Array.from({ length: CONFETTI }, (_, k) => (
          <span key={`${step}-${k}`} className={`mg-celebrate__bit mg-celebrate__bit--${k % 3}`} style={{ left: `${(k * 37 + 5) % 96}%`, animationDelay: `${(k % 7) * 0.09}s`, ['--fall' as string]: `${70 + ((k * 53) % 60)}px`, ['--rest' as string]: `${8 + ((k * 29) % 70)}px` }} />
        ))}
      </div>
      <div className="mg-celebrate__body">
        <p className="mg-celebrate__kicker">{kicker}</p>
        <div className="mg-celebrate__art" key={step}>
          {art}
        </div>
        <h2 id={labelId} className="mg-celebrate__title">
          {title}
        </h2>
        {texts.map((x) => (
          <p key={x} className="mg-celebrate__text">
            {x}
          </p>
        ))}
      </div>
      <div className="mg-celebrate__actions">
        {share ? (
          <>
            <Link href={share.href} className="mg-btn mg-btn--primary mg-btn--block" onClick={share.onClick}>
              {share.label}
            </Link>
            <button type="button" className="mg-celebrate__more" onClick={onSecondary}>
              {secondary}
            </button>
          </>
        ) : (
          <Button block onClick={onSecondary}>
            {secondary}
          </Button>
        )}
      </div>
    </dialog>
  );
}
