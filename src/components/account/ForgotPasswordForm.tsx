'use client';

import Link from '@/components/ui/Link';
import { useState, useTransition, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { requestPasswordReset } from '@/actions/account';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { TextInput } from '@/components/ui/TextInput';

/**
 * Pedido de recuperação: a resposta é sempre a mesma (não revela se o email existe). `manual` (sem Resend, R44): o pedido
 * vai para a equipa, que envia à mão um link de uso único; pede um contacto opcional para o enviar.
 */
export function ForgotPasswordForm({ manual = false }: { manual?: boolean }) {
  const t = useTranslations();
  const [email, setEmail] = useState('');
  const [contact, setContact] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const res = await requestPasswordReset({ email, ...(manual && contact.trim() && { contact: contact.trim() }) });
      if (!res.ok) return setError(res.error);
      setError(null);
      setSent(true);
    });
  }

  return (
    <form className="mg-auth-form" onSubmit={onSubmit} noValidate>
      <p className="mg-auth-form__intro">{t(manual ? 'account.forgot.manualSubtitle' : 'account.forgot.subtitle')}</p>
      {sent ? (
        <p className="mg-auth-form__sent" role="status">
          {t(manual ? 'account.forgot.manualSent' : 'account.forgot.sent')}
        </p>
      ) : (
        <>
          <Field id="forgot-email" label={t('auth.fields.email')} error={error ? t(error) : undefined}>
            <TextInput
              id="forgot-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              invalid={!!error}
              placeholder={t('auth.fields.emailPlaceholder')}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </Field>
          {manual && (
            <Field id="forgot-contact" label={t('account.forgot.contact')} hint={t('account.forgot.contactHint')}>
              <TextInput id="forgot-contact" autoComplete="tel" maxLength={120} value={contact} onChange={(e) => setContact(e.target.value)} />
            </Field>
          )}
          <Button type="submit" block loading={pending} loadingLabel={t('common.loading')}>
            {t(manual ? 'account.forgot.manualSubmit' : 'account.forgot.submit')}
          </Button>
        </>
      )}
      <p className="mg-auth-form__links">
        <Link href="/login">{t('account.forgot.backToLogin')}</Link>
      </p>
    </form>
  );
}
