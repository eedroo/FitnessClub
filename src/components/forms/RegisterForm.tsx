'use client';

import Link from '@/components/ui/Link';
import { useFormState, useFormStatus } from 'react-dom';
import { useLocale, useTranslations } from 'next-intl';
import { register, type AuthFormState } from '@/actions/auth';
import { Button } from '@/components/ui/Button';
import { Field, describedBy } from '@/components/ui/Field';
import { TextInput } from '@/components/ui/TextInput';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { appToDbLocale, isAppLocale, DB_LOCALES, type DbLocale } from '@/i18n/locales';

function SubmitButton() {
  const { pending } = useFormStatus();
  const t = useTranslations();
  return (
    <Button type="submit" block loading={pending} loadingLabel={t('common.loading')}>
      {t('auth.register.submit')}
    </Button>
  );
}

/** `coachInvite`: veio da página do convite para coach (R67); criar a conta já o aceita. */
export function RegisterForm({ coachInvite = false, name }: { coachInvite?: boolean; name?: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const [state, action] = useFormState<AuthFormState, FormData>(register, {});
  const errors = state.fieldErrors ?? {};
  const err = (key?: string) => (key ? t(key) : undefined);
  const defaultLocale: DbLocale = isAppLocale(locale) ? appToDbLocale(locale) : 'PT_PT';
  const passwordHint = t('auth.fields.passwordHint');

  return (
    <form action={action} className="mg-stack" noValidate>
      {coachInvite && <input type="hidden" name="coachInvite" value="1" />}
      {state.formError && (
        <p className="mg-form-error" role="alert">
          {t(state.formError)}
        </p>
      )}
      <Field id="register-name" label={t('auth.fields.name')} error={err(errors.name)}>
        <TextInput
          id="register-name"
          name="name"
          autoComplete="name"
          defaultValue={name}
          placeholder={t('auth.fields.namePlaceholder')}
          invalid={!!errors.name}
          aria-describedby={describedBy('register-name', { error: errors.name })}
          required
        />
      </Field>
      <Field id="register-email" label={t('auth.fields.email')} error={err(errors.email)}>
        <TextInput
          id="register-email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder={t('auth.fields.emailPlaceholder')}
          invalid={!!errors.email}
          aria-describedby={describedBy('register-email', { error: errors.email })}
          required
        />
      </Field>
      {errors.email === 'auth.errors.emailTaken' && (
        // R35: o email já tem conta: o caminho é entrar com ela, não criar outra.
        <p className="mg-form-error" role="alert">
          {t('auth.register.emailTakenLogin')} <Link href={coachInvite ? '/login?coach=1' : '/login'}>{t('auth.register.loginLink')}</Link>
        </p>
      )}
      <Field
        id="register-password"
        label={t('auth.fields.password')}
        hint={passwordHint}
        error={err(errors.password)}
      >
        <TextInput
          id="register-password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          invalid={!!errors.password}
          aria-describedby={describedBy('register-password', { hint: passwordHint, error: errors.password })}
          required
        />
      </Field>
      <SegmentedControl<DbLocale>
        name="locale"
        legend={t('auth.fields.locale')}
        defaultValue={defaultLocale}
        options={DB_LOCALES.map((value) => ({ value, label: t(`settings.languageOptions.${value}`) }))}
      />
      <div className="mg-field">
        <label className="mg-checkbox mg-checkbox--top">
          <input type="checkbox" name="acceptTerms" required aria-invalid={!!errors.acceptTerms || undefined} aria-describedby={errors.acceptTerms ? 'register-terms-error' : undefined} />
          <span>
            {t.rich('account.register.acceptTerms', {
              terms: (chunks) => <Link href="/terms" target="_blank">{chunks}</Link>,
              privacy: (chunks) => <Link href="/privacy" target="_blank">{chunks}</Link>,
            })}
          </span>
        </label>
        {errors.acceptTerms && (
          <p id="register-terms-error" className="mg-field__error" role="alert">
            {t(errors.acceptTerms)}
          </p>
        )}
      </div>
      <div className="mg-field">
        <label className="mg-checkbox mg-checkbox--top">
          <input type="checkbox" name="wellbeingConsent" required aria-invalid={!!errors.wellbeingConsent || undefined} aria-describedby={errors.wellbeingConsent ? 'register-wellbeing-error' : undefined} />
          <span>{t('account.register.wellbeingConsent')}</span>
        </label>
        {errors.wellbeingConsent && (
          <p id="register-wellbeing-error" className="mg-field__error" role="alert">
            {t(errors.wellbeingConsent)}
          </p>
        )}
      </div>
      <SubmitButton />
      <p className="mg-auth__footer">
        {t('auth.register.hasAccount')} <Link href={coachInvite ? '/login?coach=1' : '/login'}>{t('auth.register.loginLink')}</Link>
      </p>
    </form>
  );
}
