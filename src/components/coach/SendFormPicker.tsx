'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { sendCoachForm } from '@/actions/coach-forms';
import { Button } from '@/components/ui/Button';

/** Ficha › Resumo: escolher um dos modelos do coach e enviá-lo ao aluno. */
export function SendFormPicker({ studentId, forms }: { studentId: string; forms: { id: string; name: string }[] }) {
  const t = useTranslations('coach.forms');
  const te = useTranslations();
  const router = useRouter();
  const [formId, setFormId] = useState(forms[0]?.id ?? '');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  if (!forms.length) return null;
  return (
    <div className="mg-form-send">
      <select className="mg-input" value={formId} aria-label={t('pick')} onChange={(e) => setFormId(e.target.value)}>
        {forms.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
      </select>
      <Button
        variant="subtle"
        loading={pending}
        disabled={!formId}
        onClick={() =>
          start(async () => {
            const res = await sendCoachForm(formId, studentId);
            setMsg(res.ok ? { ok: true, text: t('sent') } : { ok: false, text: te(res.error) });
            if (res.ok) router.refresh();
          })
        }
      >
        {t('send')}
      </Button>
      {msg && (
        <p className={msg.ok ? 'mg-form__status mg-form__status--ok' : 'mg-form__status mg-form__status--error'} role={msg.ok ? 'status' : 'alert'}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
