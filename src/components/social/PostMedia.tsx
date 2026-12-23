import { useTranslations } from 'next-intl';
import { Trophy } from 'lucide-react';
import type { WorkoutSnapshot } from '@/lib/social/rules';
import type { PostStyle } from '@/lib/social/styles';
import { isActivityType } from '@/lib/activities/types';
import { CoverSlide } from './CoverSlide';
import { PostCarousel } from './PostCarousel';
import { WorkoutAttachment } from './WorkoutAttachment';

/**
 * As fotos e o anexo de uma publicação com estilo (R47), iguais no Feed e na pré-visualização do editor. Estilos de
 * capa: o anexo por cima da 1.ª foto e as outras a seguir, com os pontos. Separado: as fotos limpas (com «1/2») e os
 * dados por baixo — treino com séries, volume e tempo; atividade com tempo, distância e esforço; conquista com a arte.
 */
export function PostMedia({ style, images, workout, locale, author }: { style: PostStyle; images: string[]; workout: WorkoutSnapshot; locale: string; author: string }) {
  if (style !== 'SEPARATE') {
    const cover = <CoverSlide style={style} workout={workout} locale={locale} author={author} background={images[0]!} />;
    return images.length === 1 ? (
      <div className="mg-post__editorial">{cover}</div>
    ) : (
      <PostCarousel>
        {cover}
        {images.slice(1).map((src) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} className="mg-carousel__photo" src={src} alt="" loading="lazy" />
        ))}
      </PostCarousel>
    );
  }
  return (
    <>
      {images.length === 1 ? (
        <div className="mg-post__separate-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={images[0]} alt="" loading="lazy" />
        </div>
      ) : (
        <PostCarousel counter>
          {images.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} className="mg-carousel__photo" src={src} alt="" loading="lazy" />
          ))}
        </PostCarousel>
      )}
      <SeparateData workout={workout} locale={locale} />
    </>
  );
}

/** Os dados do estilo Separado, por baixo da foto. */
export function SeparateData({ workout, locale }: { workout: WorkoutSnapshot; locale: string }) {
  const t = useTranslations('social.editorial');
  const tw = useTranslations('social.workout');
  const ta = useTranslations('activities');
  const ts = useTranslations('social.separate');
  if (workout.kind !== 'session' && workout.kind !== 'activity' && workout.kind !== 'day') return <WorkoutAttachment workout={workout} locale={locale} />;
  const kg = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const num = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  let title: string;
  let stats: { label: string; value: string }[];
  let prs = 0;
  if (workout.kind === 'activity') {
    title = ta(`types.${isActivityType(workout.type) ? workout.type : 'other'}`);
    stats = [{ label: t('time'), value: ts('minutes', { n: Math.round(workout.durationSec / 60) }) }];
    if (workout.distanceMeters != null) stats.push({ label: t('distance'), value: ta('km', { km: num.format(workout.distanceMeters / 1000) }) });
    if (workout.effort != null) stats.push({ label: t('effort'), value: ts('effort', { n: workout.effort }) });
  } else {
    title = workout.kind === 'session' ? workout.name ?? tw('free') : t('dayTitle');
    prs = workout.prs;
    stats = [
      { label: t('sets'), value: String(workout.sets) },
      { label: t('volume'), value: `${kg.format(workout.volumeKg)} kg` },
      { label: t('time'), value: workout.kind === 'session' ? ts('minutes', { n: Math.round(workout.durationSec / 60) }) : ts('minutes', { n: workout.minutes }) },
    ];
  }
  return (
    <div className="mg-post-separate">
      <div className="mg-post-separate__head">
        <p className="mg-post-separate__title">{title}</p>
        {prs > 0 && (
          <span className="mg-post-separate__record">
            <Trophy size={14} aria-hidden="true" /> {ts('records', { n: prs })}
          </span>
        )}
      </div>
      <dl className="mg-post-separate__stats">
        {stats.map((s) => (
          <div key={s.label} className="mg-post-separate__stat">
            <dt>{s.label}</dt>
            <dd>{s.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
