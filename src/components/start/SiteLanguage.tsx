'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { LOCALES, LOCALE_COOKIE, LOCALE_COOKIE_OPTIONS, type AppLocale } from '@/i18n/locales';

/** O nome de cada língua nela própria. */
const NAMES: Record<AppLocale, string> = { 'pt-PT': 'Português (Portugal)', 'pt-BR': 'Português (Brasil)', en: 'English' };

/** Mudar a língua do site sem conta: guarda o mesmo cookie do registo e das Definições. */
export function SiteLanguage({ label, current }: { label: string; current: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const choose = (l: AppLocale) => {
    const { path, maxAge, sameSite } = LOCALE_COOKIE_OPTIONS;
    document.cookie = `${LOCALE_COOKIE}=${l}; path=${path}; max-age=${maxAge}; samesite=${sameSite}`;
    start(() => router.refresh());
  };
  return (
    <div role="group" aria-labelledby="site-language" aria-busy={pending || undefined}>
      <h2 id="site-language">{label}</h2>
      {LOCALES.map((l) => (
        <button key={l} type="button" lang={l} aria-pressed={l === current} onClick={() => choose(l)}>
          {NAMES[l]}
        </button>
      ))}
    </div>
  );
}
