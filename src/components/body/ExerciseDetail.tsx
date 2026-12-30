import type { ReactNode } from 'react';
import { getLocale, getTranslations } from 'next-intl/server';
import { formatGramsAsKg } from '@/lib/weight';
import { isAppLocale, intlLocale } from '@/i18n/locales';
import type { ExerciseHistoryGroup, ExerciseView } from '@/lib/fitness/types';
import { formatClock } from '@/lib/fitness/session';
import { PrTrophy } from './PrTrophy';
import { SetLine } from './SetLine';
import { formatDuration, type TimeUnit } from '@/lib/fitness/duration';
import { daySummary } from '@/lib/fitness/exercise-view';
import { ShowMore } from '@/components/ui/ShowMore';
import { ChevronDown } from 'lucide-react';
import { PostCarousel } from '@/components/social/PostCarousel';

/** "+4:02" (descanso antes desta série). */
const restText = (sec: number | null) => (sec === null ? '' : `+${formatClock(sec).replace(/^00:/, '0:').replace(/^0(\d):/, '$1:')}`);

/**
 * R73 — Histórico do exercício: uma linha por dia (data e resumo, ex.: «12 · 11 · 11 × 160 kg») que abre as séries com
 * hora, descanso e recordes. O dia mais recente vem aberto; cinco à vista e «Ver mais», sem perder nenhum. Igual na
 * vista do coach (só leitura).
 */
export async function ExerciseHistory({ groups, timezone, unit = 'sec' }: { groups: ExerciseHistoryGroup[]; timezone: string; unit?: TimeUnit }) {
  const [t, raw] = await Promise.all([getTranslations('fitness.history'), getLocale()]);
  const locale = isAppLocale(raw) ? raw : 'pt-PT';
  const il = intlLocale(locale);
  const time = new Intl.DateTimeFormat(il, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: timezone });
  const day = new Intl.DateTimeFormat(il, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const kg = (g: number) => formatGramsAsKg(g, il);
  const secs = (n: number) => (n < 0 ? (unit === 'min' ? '{list} min' : '{list} s') : formatDuration(n, unit, il));
  if (!groups.length) return <p className="mg-body-empty">{t('empty')}</p>;
  return (
    <ShowMore className="mg-ex-history" moreLabel={t('more', { n: Math.max(0, groups.length - 5) })}>
      {groups.map((g, i) => (
        <li key={g.sessionId} className="mg-ex-history__group">
          <details className="mg-ex-history__day" open={i === 0}>
            <summary className="mg-ex-history__summary">
              <span className="mg-ex-history__text">
                <span className="mg-ex-history__date">{capitalize(day.format(new Date(`${g.date}T00:00:00Z`)))}</span>
                <span className="mg-ex-history__line">{daySummary(g.sets, kg, secs, (list) => t('repsList', { list }))}</span>
              </span>
              <ChevronDown className="mg-ex-history__chevron" size={18} aria-hidden="true" />
            </summary>
            <ol className="mg-ex-history__sets">
              {[...g.sets].reverse().map((s) => (
                <li key={s.id}>
                  <SetLine
                    time={time.format(new Date(s.time))}
                    rest={restText(s.restBeforeSec) || null}
                    reps={s.durationSec != null ? null : s.reps}
                    kg={s.durationSec == null && s.weightGrams != null ? kg(s.weightGrams) : null}
                    seconds={s.durationSec}
                    unit={unit}
                    end={<PrTrophy kinds={s.prKinds} size={16} />}
                  />
                </li>
              ))}
            </ol>
          </details>
        </li>
      ))}
    </ShowMore>
  );
}

const capitalize = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

/** R73 — Fotos em cima, que se deslizam (cada uma diz a posição a leitores de ecrã), nome e o músculo principal com o equipamento. */
export async function ExerciseHero({ exercise, images }: { exercise: ExerciseView; images: string[] }) {
  const t = await getTranslations('fitness');
  const label = (ns: 'muscles' | 'equipment', k: string) => (t.has(`${ns}.${k}`) ? t(`${ns}.${k}`) : k);
  const summary = [exercise.primaryMuscles[0] && label('muscles', exercise.primaryMuscles[0]), label('equipment', exercise.equipment ?? 'none')].filter(Boolean).join(', ');
  return (
    <section className="mg-ex-hero">
      {images.length === 1 && (
        <div className="mg-ex-hero__photos">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="mg-ex-hero__photo" src={images[0]} alt={t('exercises.imageAltOf', { name: exercise.name, n: 1, total: 1 })} decoding="async" width={640} height={480} />
        </div>
      )}
      {/* R87: com duas ou mais fotos, o carrossel das publicações (pontos em baixo e «1/2» no canto). */}
      {images.length > 1 && (
        <PostCarousel counter className="mg-ex-hero__carousel" label={t('exercises.photosOf', { name: exercise.name, n: images.length })}>
          {images.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} className="mg-carousel__photo" src={src} alt={t('exercises.imageAltOf', { name: exercise.name, n: i + 1, total: images.length })} loading={i ? 'lazy' : 'eager'} decoding="async" width={640} height={480} />
          ))}
        </PostCarousel>
      )}
      <h1 className="mg-ex-hero__name">{exercise.name}</h1>
      <p className="mg-ex-hero__summary">{summary}</p>
    </section>
  );
}

/** R73 — «Como se faz», sempre fechado, com o número de passos à vista; sem instruções não aparece. */
export async function ExerciseHowTo({ instructions }: { instructions: string[] }) {
  const t = await getTranslations('fitness.exercises');
  if (!instructions.length) return null;
  return (
    <details className="mg-guide mg-guide--collapsible mg-ex-howto">
      <summary className="mg-guide__summary">
        <span>{t('howTo')}</span>
        <span className="mg-guide__summary-meta">{t('steps', { n: instructions.length })}</span>
        <ChevronDown className="mg-guide__chevron" size={18} aria-hidden="true" />
      </summary>
      <ol className="mg-ex-howto__steps">
        {instructions.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
    </details>
  );
}

/**
 * R73 — «Detalhes», fechado, depois de «Adicionar a um treino»: músculos principais e secundários, equipamento,
 * categoria, medida e nível (a linha curta passou para debaixo do nome, em `ExerciseHero`).
 */
export async function ExerciseDetail({ exercise, level, children }: { exercise: ExerciseView; level: string | null; children?: ReactNode }) {
  const t = await getTranslations('fitness');
  const label = (ns: 'muscles' | 'equipment' | 'categories', k: string) => (t.has(`${ns}.${k}`) ? t(`${ns}.${k}`) : k);
  return (
    <section className="mg-ex-detail">
      <details className="mg-guide mg-guide--collapsible">
        <summary className="mg-guide__summary">
          <span>{t('exercises.detailsTitle')}</span>
          <span className="mg-guide__summary-meta">{t('exercises.detailsMeta')}</span>
          <ChevronDown className="mg-guide__chevron" size={18} aria-hidden="true" />
        </summary>
        <div className="mg-ex-detail__meta">
          {exercise.primaryMuscles.map((m) => (
            <span key={m} className="mg-ex-detail__tag">
              {label('muscles', m)}
            </span>
          ))}
          {exercise.secondaryMuscles.map((m) => (
            <span key={m} className="mg-ex-detail__tag">
              {t('exercises.secondary', { muscle: label('muscles', m) })}
            </span>
          ))}
          <span className="mg-ex-detail__tag">{label('equipment', exercise.equipment ?? 'none')}</span>
          <span className="mg-ex-detail__tag">{label('categories', exercise.category)}</span>
          <span className="mg-ex-detail__tag">{t(`measures.${exercise.measure}`)}</span>
          {level && t.has(`levels.${level}`) && <span className="mg-ex-detail__tag">{t(`levels.${level}`)}</span>}
        </div>
        {children}
      </details>
    </section>
  );
}
