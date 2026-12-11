'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { requestAnamnesisUpdate } from '@/actions/coach';
import { Button } from '@/components/ui/Button';

/** O coach pede ao aluno para atualizar a anamnese (o aluno recebe um aviso). */
export function RequestAnamnesisButton({ studentId, disabled }: { studentId: string; disabled: boolean }) {
  const t = useTranslations('coach.anamnesis.view');
  const [done, setDone] = useState(disabled);
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      loading={pending}
      disabled={done}
      onClick={() =>
        start(async () => {
          const res = await requestAnamnesisUpdate(studentId);
          setDone(res.ok);
        })
      }
    >
      {done ? t('requestSent') : t('request')}
    </Button>
  );
}
