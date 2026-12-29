'use client';

import { finishFlow, goBack } from '@/lib/go-back';
import { addDays } from '@/lib/dates';
import { useCallback, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Calendar, ChevronRight, Clock } from 'lucide-react';
import { saveActivity } from '@/actions/activities';
import { ACTIVITY_GROUPS, ACTIVITY_KEYS, activityGroup, hasDistance, type ActivityType } from '@/lib/activities/types';
import { normalizeSearch } from '@/lib/fitness/library';
import { sessionXp } from '@/lib/gamification/xp';
import { useLeaveGuard } from '@/lib/use-leave-guard';
import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/TextInput';
import { ActivityIcon } from './ActivityIcon';
import { DurationField } from './DurationField';
import { EffortScale } from './EffortScale';

export interface ActivityFormValue {
  id?: string;
  type: ActivityType | null;
  date: string;
  time: string;
  durationMin: number;
  effort: number | null;
  distanceKm: string;
  notes: string;
}

/** «Feitas há pouco»: tipo e a última vez já escrita («Último: sábado, 33 min»). */
export interface RecentPick {
  type: ActivityType;
  meta: string;
}

type Field = 'date' | 'distance' | 'form';

/**
 * R78 — Registar ou editar uma atividade, numa só página. Primeiro o tipo (pesquisa, «Feitas há pouco» e os grupos);
 * depois a duração em grande, o dia e o início (seletores do iPhone), a distância onde faz sentido, o esforço (pode
 * ficar por indicar) e as notas. «Dá N XP» por baixo do botão ao registar. O ‹ do formulário volta à lista sem perder
 * o que já foi escrito; sair com alterações por guardar pede confirmação.
 */
export function ActivityForm({ initial, today, recent = [] }: { initial: ActivityFormValue; today: string; recent?: RecentPick[] }) {
  const t = useTranslations('activities');
  const te = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [picking, setPicking] = useState(!initial.type);
  // A lista abriu-se a partir do formulário («Mudar» ou o ‹ depois de escolher): o ‹ da lista volta ao formulário.
  const [pickerFromForm, setPickerFromForm] = useState(false);
  const [cameFromPicker, setCameFromPicker] = useState(!initial.type);
  const [q, setQ] = useState('');
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [pending, start] = useTransition();
  const saved = useRef(false);
  const set = <K extends keyof ActivityFormValue>(k: K, val: ActivityFormValue[K]) => setV((x) => ({ ...x, [k]: val }));
  const editing = !!v.id;

  const dirty = !saved.current && JSON.stringify({ ...v, type: v.type ?? initial.type }) !== JSON.stringify(initial) && !!v.type;
  const intercept = useCallback(
    (a: HTMLAnchorElement) => {
      if (!a.classList.contains('mg-body-header__back')) return false;
      if (!picking && cameFromPicker) {
        setPicking(true);
        setPickerFromForm(true);
        return true;
      }
      if (picking && pickerFromForm) {
        setPicking(false);
        return true;
      }
      return false;
    },
    [picking, cameFromPicker, pickerFromForm],
  );
  useLeaveGuard(dirty, t('leave'), intercept);

  const filtered = useMemo(() => {
    const n = normalizeSearch(q);
    return ACTIVITY_KEYS.filter((k) => !n || normalizeSearch(t(`types.${k}`)).includes(n));
  }, [q, t]);

  const choose = (k: ActivityType) => {
    set('type', k);
    setPicking(false);
    setQ('');
    if (!pickerFromForm) setCameFromPicker(true);
  };

  const save = () =>
    start(async () => {
      if (!v.type) return;
      const km = v.distanceKm.trim() ? Number(v.distanceKm.replace(',', '.')) : null;
      if (km != null && (!Number.isFinite(km) || km < 0 || km > 1000)) return setErrors({ distance: t('errors.distance') });
      setErrors({});
      const res = await saveActivity({ id: v.id, type: v.type, date: v.date, time: v.time, durationMin: v.durationMin, effort: v.effort, distanceKm: km, notes: v.notes });
      if (!res.ok) return setErrors(res.error === 'activities.errors.date' ? { date: te(res.error) } : { form: te(res.error) });
      saved.current = true;
      if (editing) return goBack(router, `/activities/${v.id}`);
      // R78: a atividade aberta toma o lugar do formulário (R59): o ‹ volta à página de antes; sem ela, a Sessões.
      finishFlow(router, `/activities/${res.data.id}`);
      router.refresh();
    });

  if (picking)
    return (
      <div className="mg-activity-picker">
        <TextInput type="search" value={q} placeholder={t('search')} aria-label={t('search')} onChange={(e) => setQ(e.target.value)} />
        {!q.trim() && recent.length > 0 && (
          <section className="mg-activity-card mg-activity-card--list" aria-labelledby="mg-recent-acts">
            <h2 id="mg-recent-acts" className="mg-activity-card__title">
              {t('recentTitle')}
            </h2>
            <ul className="mg-activity-list">
              {recent.map((r) => (
                <li key={r.type}>
                  <button type="button" className="mg-activity-list__row" onClick={() => choose(r.type)}>
                    <ActivityIcon type={r.type} size={20} />
                    <span className="mg-activity-list__text">
                      <span className="mg-activity-list__name">{t(`types.${r.type}`)}</span>
                      <span className="mg-activity-list__meta">{r.meta}</span>
                    </span>
                    <ChevronRight size={18} aria-hidden="true" className="mg-activity-list__chevron" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {ACTIVITY_GROUPS.map((g) => {
          const list = filtered.filter((k) => activityGroup(k) === g);
          if (!list.length) return null;
          return (
            <section key={g} className="mg-activity-card mg-activity-card--list" aria-labelledby={`mg-group-${g}`}>
              <h2 id={`mg-group-${g}`} className="mg-activity-card__title">
                {t(`groups.${g}`)}
              </h2>
              <ul className="mg-activity-list">
                {list.map((k) => (
                  <li key={k}>
                    <button type="button" className="mg-activity-list__row" aria-current={v.type === k ? 'true' : undefined} onClick={() => choose(k)}>
                      <ActivityIcon type={k} size={20} />
                      <span className="mg-activity-list__text">
                        <span className="mg-activity-list__name">{t(`types.${k}`)}</span>
                      </span>
                      <ChevronRight size={18} aria-hidden="true" className="mg-activity-list__chevron" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        {!filtered.length && <p className="mg-notes__empty">{t('noResults')}</p>}
      </div>
    );

  const type = v.type!;
  const dateLabel = (() => {
    const [y, m, d] = v.date.split('-').map(Number) as [number, number, number];
    const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
    const yesterday = addDays(today, -1);
    const prefix = v.date === today ? t('today') : v.date === yesterday ? t('yesterday') : new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
    return `${prefix.charAt(0).toUpperCase()}${prefix.slice(1)}, ${day}`;
  })();
  const xp = sessionXp({ sets: 0, prs: 0, activityMinutes: v.durationMin });

  return (
    <div className="mg-activity-form">
      <div className="mg-activity-card mg-activity-type">
        <ActivityIcon type={type} size={22} />
        <span className="mg-activity-type__name">{t(`types.${type}`)}</span>
        <button
          type="button"
          className="mg-activity-type__change"
          aria-label={t('changeType')}
          onClick={() => {
            setPickerFromForm(true);
            setPicking(true);
          }}
        >
          {t('change')}
        </button>
      </div>

      <DurationField value={v.durationMin} onChange={(n) => set('durationMin', n)} />

      <div className="mg-activity-card mg-activity-card--list">
        <label className="mg-activity-pick">
          <Calendar size={20} aria-hidden="true" className="mg-activity-pick__icon" />
          <span className="mg-activity-pick__text">
            <span className="mg-activity-pick__label">{t('date')}</span>
            <span className="mg-activity-pick__value">{dateLabel}</span>
          </span>
          <ChevronRight size={18} aria-hidden="true" className="mg-activity-list__chevron" />
          <input className="mg-activity-pick__native" type="date" value={v.date} max={today} aria-invalid={!!errors.date} aria-describedby={errors.date ? 'mg-err-date' : undefined} onChange={(e) => e.target.value && set('date', e.target.value)} />
        </label>
        {errors.date && (
          <p id="mg-err-date" className="mg-activity-field-error" role="alert">
            {errors.date}
          </p>
        )}
        <label className="mg-activity-pick">
          <Clock size={20} aria-hidden="true" className="mg-activity-pick__icon" />
          <span className="mg-activity-pick__text">
            <span className="mg-activity-pick__label">{t('time')}</span>
            <span className="mg-activity-pick__value">{v.time}</span>
          </span>
          <ChevronRight size={18} aria-hidden="true" className="mg-activity-list__chevron" />
          <input className="mg-activity-pick__native" type="time" value={v.time} onChange={(e) => e.target.value && set('time', e.target.value)} />
        </label>
      </div>

      {hasDistance(type) && (
        <div className="mg-activity-card">
          <label className="mg-activity-distance">
            <span className="mg-activity-card__title">{t('distanceLabel')}</span>
            <input
              className="mg-input mg-activity-distance__input"
              inputMode="decimal"
              placeholder="5,0"
              value={v.distanceKm}
              aria-invalid={!!errors.distance}
              aria-describedby={errors.distance ? 'mg-err-distance' : undefined}
              onChange={(e) => set('distanceKm', e.target.value.replace(/[^\d.,]/g, '').slice(0, 7))}
            />
            <span className="mg-activity-distance__unit">{t('kmUnit')}</span>
          </label>
          {errors.distance && (
            <p id="mg-err-distance" className="mg-activity-field-error" role="alert">
              {errors.distance}
            </p>
          )}
        </div>
      )}

      <EffortScale value={v.effort} onChange={(n) => set('effort', n)} />

      <div className="mg-activity-card">
        <label className="mg-activity-notes">
          <span className="mg-activity-card__title">{t('notes')}</span>
          <textarea className="mg-input mg-notes__input" rows={3} maxLength={1000} value={v.notes} placeholder={t('notesPlaceholder')} onChange={(e) => set('notes', e.target.value)} />
        </label>
      </div>

      <div className="mg-activity-form__bar">
        {errors.form && (
          <p className="mg-activity-field-error" role="alert">
            {errors.form}
          </p>
        )}
        <Button block loading={pending} disabled={v.durationMin < 1} onClick={save}>
          {te('common.save')}
        </Button>
        {!editing && <p className="mg-activity-form__xp">{t('xpGain', { n: xp })}</p>}
      </div>
    </div>
  );
}
