'use client';

import { useState, useTransition } from 'react';
import { saveAppConfig } from '@/actions/admin';
import { Button } from '@/components/ui/Button';

/** Configuração do app em JSON (só o que muda face aos valores por omissão). Área interna, PT-PT. */
export function AdminConfigForm({ initial }: { initial: string }) {
  const [text, setText] = useState(initial);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="mg-form">
      <textarea
        className="mg-input mg-admin-config__input"
        rows={14}
        spellCheck={false}
        aria-label="Configuração em JSON"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="mg-form__row">
        <Button
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await saveAppConfig(text);
              setMsg(res.ok ? 'Guardado.' : res.error);
            })
          }
        >
          Guardar configuração
        </Button>
      </div>
      {msg && (
        <p className="mg-admin__note" role="status">
          {msg}
        </p>
      )}
    </div>
  );
}
