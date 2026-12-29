'use client';

import { useEffect, useState, useTransition, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { deleteAccount } from '@/actions/account';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { TextInput } from '@/components/ui/TextInput';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { SettingsRowBody } from '@/components/settings/SettingsRow';
import { deleteReady } from '@/lib/settings/delete';

interface DeleteAccountDialogProps {
  /** Palavra a escrever ("APAGAR" / "DELETE"). */
  confirmWord: string;
  /** Mostra a sugestão de exportar antes (não faz sentido no onboarding). */
  showExport?: boolean;
}

/** Zona de perigo: apagar a conta e todos os dados, sem recuperação. R82: linha vermelha que abre uma folha com tudo. */
export function DeleteAccountDialog({ confirmWord, showExport = true }: DeleteAccountDialogProps) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [error, setError] = useState<{ key: string; field?: string } | null>(null);
  const [pending, startTransition] = useTransition();

  // R82: `/settings/account#delete` (âncora antiga `#danger`) abre logo a folha.
  useEffect(() => {
    if (window.location.hash === '#delete') setOpen(true);
  }, []);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!ready) return;
    startTransition(async () => {
      // Em caso de sucesso a ação termina a sessão e redireciona para /goodbye.
      const res = await deleteAccount({ password, confirmText });
      if (res && !res.ok) setError({ key: res.error, field: res.field });
    });
  }

  // R82: o botão só acende com a palavra-passe e a palavra certa escritas.
  const ready = deleteReady(password, confirmText, confirmWord);
  const fieldError = (f: string) => (error?.field === f ? t(error.key) : undefined);
  return (
    <>
      <button type="button" className="mg-set-row mg-set-row--danger" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <SettingsRowBody icon={Trash2} label={t('account.danger.open')} hint={t('settings.list.deleteHint')} />
      </button>
      <BottomSheet open={open} onClose={() => !pending && setOpen(false)} title={t('account.danger.dialogTitle')} className="mg-danger-sheet">
        <form id="delete-account-form" className="mg-danger__confirm" onSubmit={onSubmit} noValidate>
          <p className="mg-danger__text">{t('account.danger.text')}</p>
          <ul className="mg-danger__list">
            {(t.raw('account.danger.list') as string[]).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="mg-danger__text">{t('account.danger.dialogText')}</p>
          {showExport && (
            <div className="mg-danger__export">
              <p className="mg-danger__text">{t('account.danger.exportFirst')}</p>
              <a href="/api/account/export" download className="mg-btn mg-btn--ghost">
                {t('account.export.button')}
              </a>
            </div>
          )}
          <Field id="delete-password" label={t('account.currentPassword')} error={fieldError('password')}>
            <TextInput
              id="delete-password"
              type="password"
              autoComplete="current-password"
              value={password}
              invalid={!!fieldError('password')}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </Field>
          <Field id="delete-confirm" label={t('account.danger.confirmLabel', { word: confirmWord })} error={fieldError('confirmText')}>
            <TextInput
              id="delete-confirm"
              value={confirmText}
              autoComplete="off"
              autoCapitalize="characters"
              invalid={!!fieldError('confirmText')}
              onChange={(e) => setConfirmText(e.target.value)}
              required
            />
          </Field>
          {error && !error.field && (
            <p className="mg-form-error" role="alert">
              {t(error.key)}
            </p>
          )}
          <div className="mg-danger__actions">
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="danger" loading={pending} disabled={!ready}>
              {t('account.danger.submit')}
            </Button>
          </div>
        </form>
      </BottomSheet>
    </>
  );
}
