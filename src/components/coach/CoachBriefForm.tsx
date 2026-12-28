'use client';

import { finishFlow } from '@/lib/go-back';
import { useRef, useState, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Check, ChevronRight, Info, Sparkles, X } from 'lucide-react';
import { coachGenerateProgram } from '@/actions/coach';
import { EMPHASES, SPLITS, type Brief, type BriefSuggestion, type Reason } from '@/lib/coach/brief';
import { FOCUS_MAX, changedFields, briefDirty, liveSuggestion, minuteOptions, splitPreview, toggleFocus, withDays, type BriefField, type GenerateBlock } from '@/lib/coach/brief-edit';
import { MAP_MUSCLES, type MapMuscle, type Recovery } from '@/lib/body/muscles';
import { ANTERIOR_SHAPES, POSTERIOR_SHAPES } from '@/lib/body/mapShapes';
import { useLeaveGuard } from '@/lib/use-leave-guard';
import { BodyView } from '@/components/body/MuscleMap';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';

/**
 * R75 — Perguntas antes da IA: as cinco respostas já vêm com a sugestão da anamnese e o porquê. Cada linha abre uma
 * folha (as opções, a sugestão marcada, «Guardar»); o que o coach mudou diz «Mudado por ti». Os treinos por semana
 * arrastam a divisão enquanto o coach não a escolher. «Gerar rascunho» fica fixo em baixo, com o motivo quando
 * está desligado e as gerações do mês por baixo.
 */
export function CoachBriefForm({
  studentId,
  suggestion,
  level,
  block,
  quota,
  lastFailed,
}: {
  studentId: string;
  suggestion: BriefSuggestion;
  level: string;
  block: GenerateBlock | null;
  quota: { used: number; limit: number } | null;
  lastFailed: boolean;
}) {
  const t = useTranslations('coach.generate');
  const tm = useTranslations('body.map');
  const te = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [brief, setBrief] = useState<Brief>(suggestion.brief);
  const [open, setOpen] = useState<BriefField | null>(null);
  const [draft, setDraft] = useState<Brief>(suggestion.brief);
  const [full, setFull] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const sending = useRef(false);
  const [sent, setSent] = useState(false);

  const live = liveSuggestion(suggestion, brief.daysPerWeek, level);
  const changed = changedFields(brief, suggestion, level);
  useLeaveGuard(!sent && briefDirty(brief, suggestion, level), t('leave'));

  const list = (ms: string[]) => (ms.length ? new Intl.ListFormat(locale, { type: 'conjunction' }).format(ms.map((m) => tm(`muscles.${m}`))) : t('focus.none'));
  const valueOf = (f: BriefField, b: Brief) =>
    f === 'split'
      ? t(`split.options.${b.split}`)
      : f === 'days'
        ? t('days.value', { n: b.daysPerWeek })
        : f === 'minutes'
          ? t('minutes.value', { n: b.sessionMinutes })
          : f === 'emphasis'
            ? t(`emphasis.options.${b.emphasis}`)
            : list(b.focusMuscles);
  const whyText = (f: BriefField, r: Reason) => {
    const values = { ...r.values };
    if (f === 'emphasis' && typeof values.goal === 'string') values.goal = t(`emphasis.options.${values.goal}`);
    return t(`why.${f === 'days' ? 'days' : f === 'focus' ? 'focus' : f}.${r.key}`, values);
  };
  const reasonOf = (f: BriefField, s: BriefSuggestion) => (f === 'days' ? s.why.days : f === 'minutes' ? s.why.minutes : f === 'focus' ? s.why.focus : f === 'split' ? s.why.split : s.why.emphasis);
  const title = (f: BriefField) => (f === 'focus' ? t('focus.title') : t(`${f}.title`));

  const openSheet = (f: BriefField) => {
    setDraft(brief);
    setFull(false);
    setOpen(f);
  };
  const save = () => {
    if (!open) return;
    if (open === 'days') setBrief((b) => withDays(b, suggestion, draft.daysPerWeek, level));
    else if (open === 'split') setBrief((b) => ({ ...b, split: draft.split }));
    else if (open === 'minutes') setBrief((b) => ({ ...b, sessionMinutes: draft.sessionMinutes }));
    else if (open === 'emphasis') setBrief((b) => ({ ...b, emphasis: draft.emphasis }));
    else setBrief((b) => ({ ...b, focusMuscles: draft.focusMuscles }));
    setOpen(null);
  };
  // Sugestão para a folha aberta: a divisão segue os treinos já guardados.
  const sheetSuggestion = live;
  const draftDiffers = open
    ? open === 'focus'
      ? changedFields({ ...live.brief, focusMuscles: draft.focusMuscles }, suggestion, level).includes('focus')
      : valueOf(open, draft) !== valueOf(open, sheetSuggestion.brief)
    : false;
  const backToSuggestion = () => {
    if (!open) return;
    const s = sheetSuggestion.brief;
    setFull(false);
    setDraft((d) =>
      open === 'split' ? { ...d, split: s.split } : open === 'days' ? { ...d, daysPerWeek: s.daysPerWeek } : open === 'minutes' ? { ...d, sessionMinutes: s.sessionMinutes } : open === 'emphasis' ? { ...d, emphasis: s.emphasis } : { ...d, focusMuscles: s.focusMuscles },
    );
  };

  const submit = () => {
    if (block || sending.current) return;
    sending.current = true;
    setError(null);
    start(async () => {
      const res = await coachGenerateProgram(studentId, brief);
      if (!res.ok) {
        sending.current = false;
        setError(te(res.error));
        return;
      }
      setSent(true);
      finishFlow(router, '/coach/programs');
    });
  };

  const why = (f: BriefField, lead?: string) => (
    <p className="mg-brief__why">
      <Sparkles size={14} aria-hidden="true" />
      <span>
        <strong>{t('suggestedColon')}</strong> {lead ? `${lead}. ` : ''}
        {whyText(f, reasonOf(f, sheetSuggestion))}
      </span>
    </p>
  );
  const option = (f: 'split' | 'emphasis', v: string, on: boolean, suggested: boolean, onClick: () => void) => (
    <button key={v} type="button" role="radio" aria-checked={on} className={on ? 'mg-brief__option mg-brief__option--on' : 'mg-brief__option'} onClick={onClick}>
      <span className="mg-brief__option-text">
        <span className="mg-brief__option-label">
          {t(`${f}.options.${v}`)}
          {suggested && <span className="mg-brief__tag"> {t('suggested')}</span>}
        </span>
        <span className="mg-brief__option-desc">{t(`${f}.desc.${v}`)}</span>
      </span>
      <span className="mg-brief__radio" aria-hidden="true">
        {on && <Check size={14} strokeWidth={3} />}
      </span>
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

  const sheetBody = (): ReactNode => {
    if (open === 'split' || open === 'emphasis') {
      const values = open === 'split' ? SPLITS : EMPHASES;
      return (
        <div className="mg-brief__sheet">
          <div className="mg-brief__options mg-brief__options--sheet" role="radiogroup" aria-label={title(open)}>
            {values.map((v) => option(open, v, draft[open] === v, sheetSuggestion.brief[open] === v, () => setDraft((d) => ({ ...d, [open]: v }))))}
          </div>
          {why(open)}
        </div>
      );
    }
    if (open === 'days') {
      const preview = splitPreview(brief, suggestion, draft.daysPerWeek, level);
      return (
        <div className="mg-brief__sheet">
          <div className="mg-brief__chips mg-brief__chips--days" role="radiogroup" aria-label={t('days.title')}>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => chip(draft.daysPerWeek === n, String(n), suggestion.brief.daysPerWeek === n, () => setDraft((d) => ({ ...d, daysPerWeek: n })), t('days.aria', { n })))}
          </div>
          {why('days', String(suggestion.brief.daysPerWeek))}
          {preview.kind !== 'none' && (
            <p className="mg-brief__why mg-brief__why--info" role="status">
              <Info size={14} aria-hidden="true" />
              <span>
                {t(preview.kind === 'follows' ? 'days.follows' : 'days.kept', {
                  n: draft.daysPerWeek,
                  split: t(`split.options.${preview.suggested}`),
                  chosen: t(`split.options.${brief.split}`),
                })}
              </span>
            </p>
          )}
        </div>
      );
    }
    if (open === 'minutes') {
      return (
        <div className="mg-brief__sheet">
          <div className="mg-brief__chips" role="radiogroup" aria-label={t('minutes.title')}>
            {minuteOptions(suggestion.brief.sessionMinutes).map((n) =>
              chip(draft.sessionMinutes === n, t('minutes.value', { n }), suggestion.brief.sessionMinutes === n, () => setDraft((d) => ({ ...d, sessionMinutes: n }))),
            )}
          </div>
          {why('minutes')}
        </div>
      );
    }
    if (open === 'focus') {
      const pick = (m: MapMuscle) => {
        const r = toggleFocus(draft.focusMuscles, m);
        setFull(r.full);
        setDraft((d) => ({ ...d, focusMuscles: r.list }));
      };
      return (
        <div className="mg-brief__sheet">
          <p className="mg-brief__count-row">
            <span>{t('focus.hint')}</span>
            <span className="mg-brief__count">{t('focus.count', { n: draft.focusMuscles.length, max: FOCUS_MAX })}</span>
          </p>
          <div className="mg-muscle-map__views mg-brief__map">
            {[
              { shapes: ANTERIOR_SHAPES, label: tm('front') },
              { shapes: POSTERIOR_SHAPES, label: tm('back') },
            ].map((v) => (
              <BodyView
                key={v.label}
                shapes={v.shapes}
                label={v.label}
                recovery={Object.fromEntries(MAP_MUSCLES.map((m) => [m, draft.focusMuscles.includes(m) ? 'just-trained' : 'rested'])) as Record<MapMuscle, Recovery>}
                selected={null}
                onPick={pick}
                describe={(m) => `${tm(`muscles.${m}`)}: ${draft.focusMuscles.includes(m) ? t('focus.on') : t('focus.off')}`}
              />
            ))}
          </div>
          {draft.focusMuscles.length > 0 ? (
            <ul className="mg-brief__tags">
              {draft.focusMuscles.map((m) => (
                <li key={m}>
                  <button type="button" className="mg-brief__tagbtn" aria-label={t('focus.remove', { muscle: tm(`muscles.${m}`) })} onClick={() => pick(m)}>
                    {tm(`muscles.${m}`)}
                    <X size={14} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mg-brief__hint">{t('focus.none')}</p>
          )}
          <p className="mg-brief__max" role="status">
            {full ? t('focus.max', { max: FOCUS_MAX }) : ''}
          </p>
          {why('focus')}
        </div>
      );
    }
    return null;
  };

  const fields: BriefField[] = ['split', 'days', 'minutes', 'emphasis', 'focus'];
  return (
    <form
      className="mg-brief"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <ul className="mg-brief__rows">
        {fields.map((f) => {
          const isChanged = changed.includes(f);
          return (
            <li key={f}>
              <button type="button" className="mg-brief__row" onClick={() => openSheet(f)} aria-haspopup="dialog">
                <span className="mg-brief__row-text">
                  <span className="mg-brief__row-label">{title(f)}</span>
                  <span className="mg-brief__row-value">{valueOf(f, brief)}</span>
                  <span className={isChanged ? 'mg-brief__row-why mg-brief__row-why--changed' : 'mg-brief__row-why'}>
                    {isChanged ? t('changed', { value: valueOf(f, live.brief) }) : whyText(f, reasonOf(f, live))}
                  </span>
                </span>
                <ChevronRight size={18} aria-hidden="true" className="mg-brief__row-chevron" />
              </button>
            </li>
          );
        })}
      </ul>

      <section className="mg-brief__section" aria-labelledby="mg-brief-notes">
        <label id="mg-brief-notes" htmlFor="mg-brief-notes-input" className="mg-brief__title">
          {t('notes.label')}
        </label>
        <textarea
          id="mg-brief-notes-input"
          className="mg-input mg-brief__notes"
          rows={3}
          maxLength={500}
          value={brief.notes}
          placeholder={t('notes.placeholder')}
          onChange={(e) => setBrief((b) => ({ ...b, notes: e.target.value }))}
        />
        <p className="mg-brief__hint">{t('notes.hint')}</p>
      </section>

      <div className="mg-brief__bar">
        {lastFailed && !block && <p className="mg-brief__note">{t('lastFailed')}</p>}
        {error && (
          <p className="mg-form-error" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" className="mg-btn--body" loading={pending} disabled={!!block} aria-describedby="mg-brief-foot">
          <Sparkles size={18} aria-hidden="true" /> {t('submit')}
        </Button>
        <p id="mg-brief-foot" className="mg-brief__foot">
          {block === 'pending' ? t('blocked.pending') : block === 'noAi' ? t('noAi') : block === 'quota' ? t('quotaOut') : quota ? t('quota', quota) : null}
        </p>
      </div>

      <BottomSheet
        open={open !== null}
        onClose={() => setOpen(null)}
        title={open ? title(open) : ''}
        className="mg-brief-sheet"
        footer={
          <div className="mg-brief__sheet-actions">
            {draftDiffers && (
              <Button type="button" variant="ghost" onClick={backToSuggestion}>
                {t('backToSuggestion')}
              </Button>
            )}
            <Button type="button" onClick={save}>
              {t('save')}
            </Button>
          </div>
        }
      >
        {sheetBody()}
      </BottomSheet>
    </form>
  );
}
