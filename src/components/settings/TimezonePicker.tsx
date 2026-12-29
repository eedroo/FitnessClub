'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Check, Clock } from 'lucide-react';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { saveSettings } from '@/actions/settings';
import { saveOptimistic } from '@/lib/settings/optimistic';
import { filterTimezones, tzCity, tzOffset } from '@/lib/settings/timezones';
import { SettingsRowBody } from './SettingsRow';

/** R81 — Fuso: linha com a cidade e o desvio; abre uma folha com pesquisa. Escolher guarda logo. */
export function TimezonePicker({ initial, timezones }: { initial: string; timezones: string[] }) {
  const t = useTranslations();
  const router = useRouter();
  const [tz, setTz] = useState(initial);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const shown = useMemo(() => filterTimezones(timezones, query), [timezones, query]);

  const choose = (next: string) => {
    setOpen(false);
    setQuery('');
    start(async () => {
      setError(null);
      const err = await saveOptimistic(next, tz, setTz, async (timezone) => {
        const res = await saveSettings({ timezone });
        return res.ok ? res : { ok: false, error: res.fieldErrors?.timezone ?? res.formError };
      });
      if (err) setError(t(err));
      else router.refresh();
    });
  };

  return (
    <>
      <button type="button" className="mg-set-row" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <SettingsRowBody icon={Clock} label={t('settings.timezone')} hint={t('settings.timezoneHint')} value={`${tzCity(tz)} ${tzOffset(tz)}`} />
      </button>
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
      <BottomSheet open={open} onClose={() => setOpen(false)} title={t('settings.timezone')} className="mg-set-tz">
        <label className="mg-visually-hidden" htmlFor="settings-tz-search">
          {t('settings.list.tzSearch')}
        </label>
        <input
          id="settings-tz-search"
          className="mg-input mg-set-tz__search"
          type="search"
          value={query}
          placeholder={t('settings.list.tzSearch')}
          autoComplete="off"
          onChange={(e) => setQuery(e.target.value)}
        />
        <ul className="mg-set-tz__list">
          {shown.map((zone) => (
            <li key={zone}>
              <button type="button" className="mg-set-tz__option" aria-current={zone === tz ? 'true' : undefined} onClick={() => choose(zone)}>
                <span className="mg-set-tz__city">{tzCity(zone)}</span>
                <span className="mg-set-tz__zone">
                  {zone.replaceAll('_', ' ')} · {tzOffset(zone)}
                </span>
                {zone === tz && <Check className="mg-set-tz__check" size={18} aria-hidden="true" />}
              </button>
            </li>
          ))}
          {shown.length === 0 && <li className="mg-set-tz__empty">{t('settings.list.tzNone')}</li>}
        </ul>
      </BottomSheet>
    </>
  );
}
