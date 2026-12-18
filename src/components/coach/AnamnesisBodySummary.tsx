import { getTranslations } from 'next-intl/server';
import { Ruler } from 'lucide-react';
import { formatGramsAsKg } from '@/lib/weight';
import type { AnamnesisBodyView } from '@/lib/coach/anamnesis-body-server';

/**
 * Ficha › Anamnese › corpo (só o coach): frase-resumo (IMC, peso adequado para a altura e gordura estimada), os
 * números, a meta de peso e as fotos do antes. Sem o consentimento de saúde do aluno, só o aviso.
 */
export async function AnamnesisBodySummary({ body, name, locale }: { body: AnamnesisBodyView; name: string; locale: string }) {
  const t = await getTranslations('coach.anamnesis.bodyView');
  const tg = await getTranslations('coach.anamnesis.body.goals');
  const kg = (g: number) => formatGramsAsKg(g, locale);
  const n1 = (v: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(v);
  const { summary: s } = body;

  if (!body.consent) {
    return (
      <section className="mg-anamnesis-view__health mg-anamnesis-bodyview">
        <h3 className="mg-anamnesis-view__title">
          <Ruler size={18} aria-hidden="true" /> {t('title')}
        </h3>
        <p className="mg-coach-hint">{t('noConsent')}</p>
      </section>
    );
  }

  const parts: string[] = [];
  if (s.bmi !== null) parts.push(s.bmiClass ? t('sentence.bmi', { name, bmi: n1(s.bmi), cls: t(`classes.${s.bmiClass}`) }) : t('sentence.bmiOnly', { name, bmi: n1(s.bmi) }));
  if (s.healthy && body.heightCm) parts.push(t('sentence.healthy', { height: body.heightCm, min: kg(s.healthy.minGrams), max: kg(s.healthy.maxGrams) }));
  if (s.fat) parts.push(t('sentence.fat', { min: s.fat.min, max: s.fat.max }));
  const rows: [string, string | null][] = [
    [t('height'), body.heightCm ? `${body.heightCm} cm` : null],
    [t('age'), s.age !== null ? t('years', { n: s.age }) : null],
    [t('weight'), body.grams ? `${kg(body.grams)} kg` : null],
    [t('bmi'), s.bmi !== null ? n1(s.bmi) + (s.bmiClass ? ` · ${t(`classes.${s.bmiClass}`)}` : '') : null],
    [t('healthy'), s.healthy ? t('kgRange', { min: kg(s.healthy.minGrams), max: kg(s.healthy.maxGrams) }) : null],
    [t('fat'), s.fat ? t('pctRange', { min: s.fat.min, max: s.fat.max }) : null],
    [
      t('goal'),
      body.goal
        ? [
            tg(`${body.goal.direction}.name`),
            body.goal.targetGrams ? t('target', { kg: kg(body.goal.targetGrams) }) : null,
            body.goal.direction === 'MAINTAIN' ? null : body.goal.weeklyRateGrams ? t('rate', { kg: kg(body.goal.weeklyRateGrams) }) : t('ratePending'),
          ]
            .filter(Boolean)
            .join(' · ')
        : null,
    ],
  ];
  const filled = rows.filter(([, v]) => v);
  const hasPhotos = body.photos.front || body.photos.side;

  return (
    <section className="mg-anamnesis-view__health mg-anamnesis-bodyview">
      <h3 className="mg-anamnesis-view__title">
        <Ruler size={18} aria-hidden="true" /> {t('title')}
      </h3>
      {parts.length > 0 && <p className="mg-anamnesis-bodyview__sentence">{parts.join(' ')}</p>}
      {filled.length > 0 ? (
        <dl className="mg-anamnesis-view__list">
          {filled.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mg-coach-hint">{t('empty')}</p>
      )}
      {(s.bmi !== null || s.fat) && <p className="mg-coach-hint">{t('estimateNote')}</p>}
      <h4 className="mg-anamnesis-bodyview__subtitle">{t('photos')}</h4>
      {hasPhotos ? (
        <div className="mg-anamnesis-body__photos">
          {(['front', 'side'] as const).map((slot) => (
            <figure key={slot} className="mg-anamnesis-body__photo">
              {body.photos[slot] ? (
                <a href={body.photos[slot]!} target="_blank" rel="noopener noreferrer" className="mg-anamnesis-body__pick">
                  {/* eslint-disable-next-line @next/next/no-img-element -- link assinado privado */}
                  <img src={body.photos[slot]!} alt={t(slot)} className="mg-anamnesis-body__img" />
                </a>
              ) : (
                <span className="mg-anamnesis-body__pick mg-anamnesis-body__empty">—</span>
              )}
              <figcaption className="mg-anamnesis-body__caption">{t(slot)}</figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <p className="mg-coach-hint">{t('noPhotos')}</p>
      )}
    </section>
  );
}
