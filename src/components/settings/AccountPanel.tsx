import { getTranslations } from 'next-intl/server';
import { KeyRound, LogOut, Mail, Sparkles } from 'lucide-react';
import { signOutEverywhere } from '@/actions/account';
import { getConfig } from '@/lib/config/server';
import { DELETE_CONFIRM_WORD } from '@/lib/validation/account';
import type { getSettingsData } from '@/lib/settings/server';
import { SettingsForm } from '@/components/forms/SettingsForm';
import { ChangeEmailForm } from '@/components/account/ChangeEmailForm';
import { ChangePasswordForm } from '@/components/account/ChangePasswordForm';
import { ResendVerificationButton } from '@/components/account/ResendVerificationButton';
import { DeleteAccountDialog } from '@/components/account/DeleteAccountDialog';
import { PremiumBadge } from '@/components/premium/PremiumBadge';
import { PremiumRequest } from '@/components/premium/PremiumRequest';
import { SettingsGroup, SettingsRowBody } from './SettingsRow';

type Data = Awaited<ReturnType<typeof getSettingsData>>;

/**
 * R81 — Conta: nome (Guardar), email (estado só com a verificação ligada), palavra-passe, plano (o pedido de Premium
 * de hoje), terminar em todos os dispositivos e apagar a conta.
 */
export async function AccountPanel({ data }: { data: Data }) {
  const [t, ta, cfg] = await Promise.all([getTranslations('settings'), getTranslations('account'), getConfig()]);
  const { user } = data;
  if (!user) return null;
  const emailVerification = cfg.account.emailVerification;
  const premium = data.entitlements.plan === 'PREMIUM';

  return (
    <div className="mg-set-sections">
      <SettingsGroup id="settings-name">
        <div className="mg-set-group__pad">
          <SettingsForm part="profile" initial={{ name: user.name, locale: user.locale, theme: user.theme, timezone: user.timezone }} timezones={[user.timezone]} />
        </div>
      </SettingsGroup>

      <SettingsGroup id="settings-access" title={t('list.access')}>
        <details className="mg-set-disclosure">
          <summary className="mg-set-row">
            <SettingsRowBody
              icon={Mail}
              label={t('email')}
              hint={
                emailVerification ? (
                  <>
                    {user.email} · <span className={user.emailVerifiedAt ? 'mg-set-ok' : undefined}>{user.emailVerifiedAt ? ta('email.verified') : ta('email.unverified')}</span>
                  </>
                ) : (
                  user.email
                )
              }
              value={t('list.change')}
            />
          </summary>
          <div className="mg-set-group__pad">
            {emailVerification && !user.emailVerifiedAt && <ResendVerificationButton />}
            <ChangeEmailForm />
          </div>
        </details>
        <details className="mg-set-disclosure">
          <summary className="mg-set-row">
            <SettingsRowBody icon={KeyRound} label={t('list.password')} value={t('list.change')} />
          </summary>
          <div className="mg-set-group__pad">
            <ChangePasswordForm />
          </div>
        </details>
      </SettingsGroup>

      <SettingsGroup id="settings-plan" title={t('list.plan')}>
        <div className="mg-set-row mg-set-row--static">
          <SettingsRowBody icon={Sparkles} label={premium ? t('list.planPremium') : t('list.planFree')} value={premium ? <PremiumBadge /> : undefined} chevron={false} />
        </div>
        {!premium && (
          <div className="mg-set-group__pad">
            <PremiumRequest requested={!!user.premiumRequestedAt} />
          </div>
        )}
      </SettingsGroup>

      <SettingsGroup id="settings-sessions" title={t('sections.sessions')}>
        <form action={signOutEverywhere}>
          <button type="submit" className="mg-set-row mg-set-row--action">
            <SettingsRowBody icon={LogOut} label={ta('sessions.button')} hint={t('list.sessionsHint')} chevron={false} />
          </button>
        </form>
      </SettingsGroup>

      <SettingsGroup id="delete" title={t('list.deleteTitle')}>
        <div className="mg-set-group__pad">
          <DeleteAccountDialog confirmWord={DELETE_CONFIRM_WORD[user.locale]} />
        </div>
      </SettingsGroup>
    </div>
  );
}
