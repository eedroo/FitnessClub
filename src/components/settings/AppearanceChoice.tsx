'use client';

import { useTheme } from 'next-themes';
import { useTranslations } from 'next-intl';
import { saveSettings } from '@/actions/settings';
import { prefToNextTheme, type ThemePref } from '@/lib/theme';
import { ChoiceList } from './ChoiceList';
import { useIsIos } from './useIsIos';

const THEMES: ThemePref[] = ['LIGHT', 'DARK', 'SYSTEM'];

/** R81 — Aparência: Claro, Escuro, Igual ao iPhone (noutros dispositivos, Igual ao sistema). Aplica logo. */
export function AppearanceChoice({ initial }: { initial: ThemePref }) {
  const t = useTranslations('settings');
  const { setTheme } = useTheme();
  const ios = useIsIos();
  return (
    <ChoiceList<ThemePref>
      name="theme"
      legend={t('theme')}
      initial={initial}
      options={THEMES.map((value) => ({
        value,
        label: value === 'SYSTEM' ? t(ios ? 'list.themeIphone' : 'list.themeSystem') : t(`themeOptions.${value}`),
      }))}
      onPreview={(v) => setTheme(prefToNextTheme(v))}
      save={(theme) => saveSettings({ theme })}
    />
  );
}

/** O valor da linha «Aparência» na lista. */
export function AppearanceValue({ theme }: { theme: ThemePref }) {
  const t = useTranslations('settings');
  const ios = useIsIos();
  return <>{theme === 'SYSTEM' ? t(ios ? 'list.themeIphoneShort' : 'list.themeSystemShort') : t(`themeOptions.${theme}`)}</>;
}
