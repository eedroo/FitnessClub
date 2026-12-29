'use client';

import { useState, useTransition } from 'react';
import { saveAppConfig } from '@/actions/admin';
import { Button } from '@/components/ui/Button';
import type { ConfigGroup } from '@/lib/config/fields';
import { useAdminConfirm } from './AdminConfirm';

/** Configuração do app em formulário (números e interruptores por grupo, sem JSON). Área interna, PT-PT. */
export function AdminConfigForm({ groups, initial, defaults }: { groups: ConfigGroup[]; initial: Record<string, number | boolean>; defaults: Record<string, number | boolean> }) {
  const [values, setValues] = useState<Record<string, number | boolean | string>>(initial);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [ask, askSheet] = useAdminConfirm();
  // R83: o que difere do valor de origem fica marcado (como está guardado ou como está escrito).
  const changed = (path: string) => {
    const v = values[path];
    const def = defaults[path];
    const n = typeof v === 'string' ? Number(v.replace(',', '.')) : v;
    return n !== def;
  };
  const set = (path: string, v: number | boolean | string) => {
    setValues((s) => ({ ...s, [path]: v }));
    setMsg(null);
  };
  const save = () =>
    start(async () => {
      // R83: vale logo para toda a gente; pede sempre confirmação.
      if (!(await ask({ title: 'Guardar a configuração?', text: 'Os valores novos valem logo para toda a gente.', action: 'Guardar para todos' }))) return;
      const out: Record<string, number | boolean> = {};
      for (const [k, v] of Object.entries(values)) {
        const n = typeof v === 'string' ? Number(v.replace(',', '.')) : v;
        if (typeof n === 'number' && (v === '' || Number.isNaN(n))) return setMsg('Há um campo vazio ou inválido.');
        out[k] = n;
      }
      const res = await saveAppConfig(out);
      setMsg(res.ok ? 'Guardado. Vale já para toda a gente.' : res.error);
    });
  return (
    <div className="mg-form">
      {groups.map((g) => (
        <fieldset key={g.title} className="mg-admin-config__group">
          <legend className="mg-admin-config__title">{g.title}</legend>
          {g.note && <p className="mg-admin__note">{g.note}</p>}
          {g.fields.map((f) => {
            const v = values[f.path];
            const def = defaults[f.path];
            const id = `cfg-${f.path}`;
            return (
              <div key={f.path} className={changed(f.path) ? 'mg-admin-config__row mg-admin-config__row--changed' : 'mg-admin-config__row'}>
                <label htmlFor={id} className="mg-admin-config__label">
                  {f.label}
                  {changed(f.path) && <span className="mg-admin-config__changed">Alterado</span>}
                  <span className="mg-admin-config__hint">
                    {f.hint ? `${f.hint} ` : ''}Por omissão: {typeof def === 'boolean' ? (def ? 'ligado' : 'desligado') : `${def}${f.unit ? ` ${f.unit}` : ''}`}
                  </span>
                </label>
                {typeof def === 'boolean' ? (
                  <input id={id} type="checkbox" className="mg-admin-config__check" checked={v === true} onChange={(e) => set(f.path, e.target.checked)} />
                ) : (
                  <span className="mg-admin-config__value">
                    <input
                      id={id}
                      className="mg-input mg-admin-config__input"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={f.max}
                      step={f.scale ? 0.5 : 1}
                      value={String(v)}
                      onChange={(e) => set(f.path, e.target.value)}
                    />
                    <span className="mg-admin-config__unit">{f.unit ?? ""}</span>
                  </span>
                )}
              </div>
            );
          })}
        </fieldset>
      ))}
      <div className="mg-form__row">
        <Button disabled={pending} onClick={save}>
          Guardar configuração
        </Button>
      </div>
      {msg && (
        <p className="mg-admin__note" role="status">
          {msg}
        </p>
      )}
      {askSheet}
    </div>
  );
}
