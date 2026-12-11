'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';

/** Pede um resumo/relatório à IA (a action vem já ligada ao aluno, se for o caso). */
export function CoachAiButton({ action, label }: { action: () => Promise<{ ok: boolean; error?: string }>; label: string }) {
  const t = useTranslations('coach.ai');
  const te = useTranslations();
  const router = useRouter();
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="mg-coach-remind">
      <Button
        variant="subtle"
        loading={pending}
        disabled={status?.ok}
        onClick={() =>
          start(async () => {
            const res = await action();
            setStatus(res.ok ? { ok: true, text: t('queued') } : { ok: false, text: te(res.error ?? 'common.errors.generic') });
            if (res.ok) window.setTimeout(() => router.refresh(), 4000);
          })
        }
      >
        <Sparkles size={14} aria-hidden="true" /> {label}
      </Button>
      {status && (
        <span className={status.ok ? 'mg-coach-hint' : 'mg-form__status mg-form__status--error'} role={status.ok ? 'status' : 'alert'}>
          {status.text}
        </span>
      )}
    </span>
  );
}
