'use client';

import { useCallback, useRef, useState, type ReactNode } from 'react';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';

export interface ConfirmOptions {
  title: string;
  text: ReactNode;
  action: string; // «Enviar», «Mudar para todos», «Apagar»
  danger?: boolean;
  /** Texto do botão que recusa (por omissão «Cancelar»). */
  cancel?: string;
}

/**
 * R83 — Confirmação em folha (foco preso, Esc fecha) para o que muda a app para toda a gente ou não se desfaz:
 * `const [confirm, sheet] = useAdminConfirm()`, `if (!(await confirm({...}))) return;` e `{sheet}` no JSX.
 * Fechar a folha é o mesmo que «Cancelar».
 */
export function useAdminConfirm(): [(o: ConfirmOptions) => Promise<boolean>, ReactNode] {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const confirm = useCallback(
    (o: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        resolver.current?.(false);
        resolver.current = resolve;
        // Fora da transição de quem pergunta: dentro de uma ação assíncrona o React só mostraria a folha no fim.
        window.setTimeout(() => setOpts(o), 0);
      }),
    [],
  );
  const done = (ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setOpts(null);
  };
  const sheet = (
    <BottomSheet
      open={!!opts}
      onClose={() => done(false)}
      title={opts?.title ?? ''}
      className="mg-admin-confirm"
      footer={
        <div className="mg-admin-confirm__actions">
          <Button variant="subtle" onClick={() => done(false)}>
            {opts?.cancel ?? 'Cancelar'}
          </Button>
          <Button variant={opts?.danger ? 'danger' : 'primary'} onClick={() => done(true)}>
            {opts?.action ?? ''}
          </Button>
        </div>
      }
    >
      <div className="mg-admin-confirm__text">{opts?.text}</div>
    </BottomSheet>
  );
  return [confirm, sheet];
}
