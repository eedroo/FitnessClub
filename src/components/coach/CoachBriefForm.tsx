'use client';

import { finishFlow } from '@/lib/go-back';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Sparkles } from 'lucide-react';
import { coachGenerateProgram } from '@/actions/coach';
import { BRIEF_MINUTES, EMPHASES, SPLITS, type Brief, type BriefSuggestion, type Reason } from '@/lib/coach/brief';
import { MAP_MUSCLES, type MapMuscle, type Recovery } from '@/lib/body/muscles';
import { ANTERIOR_SHAPES, POSTERIOR_SHAPES } from '@/lib/body/mapShapes';
import { BodyView } from '@/components/body/MuscleMap';
import { Button } from '@/components/ui/Button';

/**
 * Briefing do coach antes de a IA gerar: divisão, treinos por semana, minutos, ênfase, músculos em foco e notas.
 * Cada pergunta traz a sugestão feita a partir da anamnese e o porquê; o coach decide.
 */
export function CoachBriefForm({ studentId, suggestion, disabled }: { studentId: string; suggestion: BriefSuggestion; disabled: boolean }) {
  const t = useTranslations('coach.generate');
  const tm = useTranslations('body.map');
  const te = useTranslations();
  const router = useRouter();
  const [brief, setBrief] = useState<Brief>(suggestion.brief);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const s = suggestion.brief;
  const set = <K extends keyof Brief>(k: K, v: Brief[K]) => setBrief((b) => ({ ...b, [k]: v }));

  const why = (section: keyof BriefSuggestion['why'], r: Reason) => {
    const values = { ...r.values };
    if (section === 'emphasis' && typeof values.goal === 'string') values.goal = t(`emphasis.options.${values.goal}`);
    return (
      <p className="mg-brief__why">
        <Sparkles size={14} aria-hidden="true" />
        <span>
          <strong>{t('suggested')}</strong> {t(`why.${section}.${r.key}`, values)}
        </span>
      </p>
    );
  };
  const option = (on: boolean, label: string, desc: string | null, suggested: boolean, onClick: () => void) => (
    <button key={label} type="button" role="radio" aria-checked={on} className={on ? 'mg-brief__option mg-brief__option--on' : 'mg-brief__option'} onClick={onClick}>
      <span className="mg-brief__option-text">
        <span className="mg-brief__option-label">{label}</span>
        {desc && <span className="mg-brief__option-desc">{desc}</span>}
      </span>
      {suggested && <span className="mg-brief__badge">{t('suggested')}</span>}
    </button>
  );
  const chip = (on: boolean, label: string, suggested: boolean, onClick: () => void, aria?: string) => (
    <button
      key={label}
      type="button"
      role="radio"
      aria-checked={on}
      aria-label={aria}
      className={`mg-brief__chip${on ? ' mg-brief__chip--on' : ''}${suggested ? ' mg-brief__chip--suggested' : ''}`}
      onClick={onClick}
    >
      {label}
    </button>
  );
  const toggleMuscle = (m: MapMuscle) =>
    set('focusMuscles', brief.focusMuscles.includes(m) ? brief.focusMuscles.filter((x) => x !== m) : brief.focusMuscles.length < 5 ? [...brief.focusMuscles, m] : brief.focusMuscles);

  const submit = () =>
    start(async () => {
      const res = await coachGenerateProgram(studentId, brief);
      if (!res.ok) return setError(te(res.error));
      finishFlow(router, '/coach/programs');
    });

  return (
    <form
      className="mg-brief"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <fieldset className="mg-brief__section">
        <legend className="mg-brief__title">{t('split.title')}</legend>
        <div className="mg-brief__options" role="radiogroup" aria-label={t('split.title')}>
          {SPLITS.map((v) => option(brief.split === v, t(`split.options.${v}`), t(`split.desc.${v}`), s.split === v, () => set('split', v)))}
        </div>
        {why('split', suggestion.why.split)}
      </fieldset>

      <fieldset className="mg-brief__section">
        <legend className="mg-brief__title">{t('days.title')}</legend>
        <div className="mg-brief__chips" role="radiogroup" aria-label={t('days.title')}>
          {[1, 2, 3, 4, 5, 6, 7].map((n) => chip(brief.daysPerWeek === n, String(n), s.daysPerWeek === n, () => set('daysPerWeek', n), t('days.aria', { n })))}
        </div>
        {why('days', suggestion.why.days)}
      </fieldset>

      <fieldset className="mg-brief__section">
        <legend className="mg-brief__title">{t('minutes.title')}</legend>
        <div className="mg-brief__chips" role="radiogroup" aria-label={t('minutes.title')}>
          {[...new Set([...BRIEF_MINUTES, s.sessionMinutes])]
            .sort((a, b) => a - b)
            .map((n) => chip(brief.sessionMinutes === n, t('minutes.value', { n }), s.sessionMinutes === n, () => set('sessionMinutes', n)))}
        </div>
        {why('minutes', suggestion.why.minutes)}
      </fieldset>

      <fieldset className="mg-brief__section">
        <legend className="mg-brief__title">{t('emphasis.title')}</legend>
        <div className="mg-brief__options" role="radiogroup" aria-label={t('emphasis.title')}>
          {EMPHASES.map((v) => option(brief.emphasis === v, t(`emphasis.options.${v}`), t(`emphasis.desc.${v}`), s.emphasis === v, () => set('emphasis', v)))}
        </div>
        {why('emphasis', suggestion.why.emphasis)}
      </fieldset>

      <fieldset className="mg-brief__section">
        <legend className="mg-brief__title">{t('focus.title')}</legend>
        <p className="mg-brief__hint">{t('focus.hint')}</p>
        <div className="mg-muscle-map__views mg-brief__map">
          {[
            { shapes: ANTERIOR_SHAPES, label: tm('front') },
            { shapes: POSTERIOR_SHAPES, label: tm('back') },
          ].map((v) => (
            <BodyView
              key={v.label}
              shapes={v.shapes}
              label={v.label}
              recovery={Object.fromEntries(MAP_MUSCLES.map((m) => [m, brief.focusMuscles.includes(m) ? 'just-trained' : 'rested'])) as Record<MapMuscle, Recovery>}
              selected={null}
              onPick={toggleMuscle}
              describe={(m) => `${tm(`muscles.${m}`)}: ${brief.focusMuscles.includes(m) ? t('focus.on') : t('focus.off')}`}
            />
          ))}
        </div>
        <p className="mg-brief__chosen">{brief.focusMuscles.length ? brief.focusMuscles.map((m) => tm(`muscles.${m}`)).join(' · ') : t('focus.none')}</p>
        {why('focus', suggestion.why.focus)}
      </fieldset>

      <fieldset className="mg-brief__section">
        <legend className="mg-brief__title">{t('notes.label')}</legend>
        <textarea className="mg-input mg-brief__notes" rows={3} maxLength={500} value={brief.notes} placeholder={t('notes.placeholder')} onChange={(e) => set('notes', e.target.value)} />
        <p className="mg-brief__hint">{t('notes.hint')}</p>
      </fieldset>

      {error && (
        <p className="mg-form-error" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" className="mg-btn--body" loading={pending} disabled={disabled}>
        {t('submit')}
      </Button>
    </form>
  );
}
