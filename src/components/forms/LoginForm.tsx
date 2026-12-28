'use client';

import Link from '@/components/ui/Link';
import { useFormState, useFormStatus } from 'react-dom';
import { useTranslations } from 'next-intl';
import { login, type AuthFormState } from '@/actions/auth';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { TextInput } from '@/components/ui/TextInput';

function SubmitButton() {
  const { pending } = useFormStatus();
  const t = useTranslations();
  return (
    <Button type="submit" block loading={pending} loadingLabel={t('common.loading')}>
      {t('auth.login.submit')}
    </Button>
  );
}

/** `coachInvite`: veio da página do convite para coach (R67); entrar já o aceita. */
export function LoginForm({ coachInvite = false }: { coachInvite?: boolean }) {
  const t = useTranslations();
  const [state, action] = useFormState<AuthFormState, FormData>(login, {});

  return (
    <form action={action} className="mg-stack" noValidate>
      {coachInvite && <input type="hidden" name="coachInvite" value="1" />}
      {state.formError && (
        <p className="mg-form-error" role="alert">
          {t(state.formError)}
        </p>
      )}
      <Field id="login-email" label={t('auth.fields.email')}>
        <TextInput
          id="login-email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder={t('auth.fields.emailPlaceholder')}
          required
        />
      </Field>
      <Field id="login-password" label={t('auth.fields.password')}>
        <TextInput id="login-password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      <p className="mg-auth__footer">
        <Link href="/forgot-password">{t('account.forgot.link')}</Link>
      </p>
      <SubmitButton />
      <p className="mg-auth__footer">
        {t('auth.login.noAccount')} <Link href={coachInvite ? '/register?coach=1' : '/register'}>{t('auth.login.registerLink')}</Link>
      </p>
    </form>
  );
}
