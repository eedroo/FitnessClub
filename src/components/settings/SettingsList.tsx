import { getTranslations } from 'next-intl/server';
import { Bell, Clock3, Dumbbell, Eye, FileText, Globe, GraduationCap, LayoutDashboard, Lightbulb, LogOut, Palette, Scale, ShieldCheck, Target } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Link from '@/components/ui/Link';
import { AdminSwitchLink } from '@/components/admin/AdminSwitchLink';
import { Avatar } from '@/components/social/Avatar';
import { PremiumBadge } from '@/components/premium/PremiumBadge';
import { BodyHeader } from '@/components/body/BodyHeader';
import { logout } from '@/actions/auth';
import { CURRENT_RELEASE } from '@/lib/release';
import { SETTINGS_HREF, settingsGroups, type SettingsRowKey } from '@/lib/settings/rows';
import type { getSettingsData } from '@/lib/settings/server';
import { SettingsGroup, SettingsRow, SettingsRowBody } from './SettingsRow';
import { PushStatusValue } from './PushStatusValue';
import { AppearanceValue } from './AppearanceChoice';

type Data = Awaited<ReturnType<typeof getSettingsData>>;

const ICONS: Record<SettingsRowKey, LucideIcon> = {
  admin: LayoutDashboard,
  coach: GraduationCap,
  trainingProfile: Target,
  training: Clock3,
  weighIn: Scale,
  notifications: Bell,
  appearance: Palette,
  language: Globe,
  privacy: Eye,
  data: ShieldCheck,
  request: Lightbulb,
  legal: FileText,
};

const LANG_SHORT = { PT_PT: 'PT', PT_BR: 'BR', EN: 'EN' } as const;

/** R81 — A lista das Definições: a pessoa em cima, os grupos com o valor atual, «Terminar sessão» e a versão. */
export async function SettingsList({ data }: { data: Data }) {
  const [t, tf, tAuth, tn] = await Promise.all([getTranslations('settings'), getTranslations('fitness'), getTranslations('auth'), getTranslations('coach.nav')]);
  const { user, prefs, account, coachCtx } = data;
  if (!user) return null;
  const name = user.socialProfile?.displayName ?? user.name;

  const coachValue = coachCtx.profile ? t(`list.coachStatus.${coachCtx.profile.status}`) : (data.coachName ?? undefined);
  const values: Partial<Record<SettingsRowKey, React.ReactNode>> = {
    coach: coachValue,
    trainingProfile: data.profileRow ? (data.days ? t('list.days', { n: data.days }) : undefined) : t('list.toFill'),
    training: tf('welcome.seconds', { n: prefs.defaultRestSec }),
    weighIn: t(`training.weighInOptions.${prefs.weighInFrequency}`),
    notifications: <PushStatusValue />,
    appearance: <AppearanceValue theme={user.theme} />,
    language: LANG_SHORT[user.locale],
  };
  const hints: Partial<Record<SettingsRowKey, string>> = {
    coach: coachCtx.profile ? t('list.coachHint') : t('list.studentHint'),
  };

  return (
    <div className="mg-set-list">
      <BodyHeader title={t('title')} backHref={account.pro ? '/corpo' : '/locked'} backLabel={account.pro ? tn('me') : tf('title')} />
      <Link href="/settings/account" className="mg-set-person">
        <Avatar name={name} url={user.socialProfile?.avatarUrl ?? null} size={56} />
        <span className="mg-set-person__text">
          <span className="mg-set-person__name">
            {name}
            {data.entitlements.plan === 'PREMIUM' && <PremiumBadge />}
          </span>
          <span className="mg-set-person__email">{user.email}</span>
        </span>
        <SettingsRowBody label="" chevron />
      </Link>

      {settingsGroups(account, { privacyPage: account.pro && !!user.socialProfile }).map((g) => (
        <SettingsGroup key={g.key} id={`settings-group-${g.key}`} title={g.key === 'admin' ? undefined : t(`list.groups.${g.key}`)}>
          {g.rows.map((key) =>
            key === 'admin' ? (
              <AdminSwitchLink key={key} to="admin" className="mg-set-row">
                <SettingsRowBody icon={ICONS.admin} label={t('admin.title')} hint={t('admin.text')} />
              </AdminSwitchLink>
            ) : (
              <SettingsRow key={key} href={SETTINGS_HREF[key]} icon={key === 'training' ? Dumbbell : ICONS[key]} label={t(`list.rows.${key}`)} hint={hints[key]} value={values[key]} />
            ),
          )}
        </SettingsGroup>
      ))}

      <form action={logout} className="mg-set-group__card">
        <button type="submit" className="mg-set-row mg-set-row--action">
          <SettingsRowBody icon={LogOut} label={tAuth('logout')} chevron={false} />
        </button>
      </form>
      <p className="mg-set-list__version">{t('list.version', { version: CURRENT_RELEASE })}</p>
    </div>
  );
}
