import Image from 'next/image';
import { useTranslations } from 'next-intl';
import type { WorkoutSnapshot } from '@/lib/social/rules';
import type { CoverStyle } from '@/lib/social/styles';
import { editorialContent } from '@/lib/social/editorial';
import { EditorialSlide } from './EditorialSlide';

/**
 * O anexo por cima da 1.ª foto, num dos quatro estilos de capa (R47). Clássico: o slide editorial de sempre. Rodapé:
 * a parte de cima da foto livre e os dados juntos em baixo. Número: um número em gigante (recorde, volume, distância ou
 * tempo). Vidro: os dados num cartão de vidro. Os quatro têm os mesmos dados; nas conquistas a arte ocupa o lugar dos
 * números (e o Número não existe: cai no Clássico).
 */
export function CoverSlide({
  style,
  workout,
  locale,
  author,
  background,
}: {
  style: CoverStyle;
  workout: WorkoutSnapshot;
  locale: string;
  author: string;
  background: string;
}) {
  const t = useTranslations('social.editorial');
  const tw = useTranslations('social.workout');
  const ta = useTranslations('activities');
  const tg = useTranslations('game');
  const tr = useTranslations('ranking');
  const tc = useTranslations('common');
  const content = editorialContent(workout, locale, { t, tw, ta, tg, tr });
  if (style === 'CLASSIC' || (style === 'NUMBER' && !content.hero)) {
    return <EditorialSlide workout={workout} locale={locale} author={author} background={background} />;
  }
  const { kicker, title, stats, list, art, hero } = content;
  // No Número, o número grande sai da grelha de baixo (não aparece duas vezes).
  const rest = style === 'NUMBER' && hero ? stats.filter((s) => !(s.value === hero.value && s.unit === hero.unit) && !s.value.startsWith(hero.value)) : stats;
  const data = (
    <>
      {style === 'NUMBER' && hero ? (
        <div className="mg-cover__hero">
          <p className="mg-cover__hero-label">{hero.label}</p>
          <p className="mg-cover__hero-value">
            {hero.value}
            {hero.unit && <span className="mg-cover__hero-unit"> {hero.unit}</span>}
          </p>
        </div>
      ) : (
        <>
          {art && <Image className="mg-cover__art" src={art} alt="" width={120} height={120} />}
          <h3 className="mg-cover__title">{title}</h3>
        </>
      )}
      {rest.length > 0 && (
        <dl className="mg-cover__stats">
          {rest.map((s) => (
            <div key={s.label} className="mg-cover__stat">
              <dt>{s.label}</dt>
              <dd>
                {s.value}
                {s.unit && <span className="mg-cover__unit"> {s.unit}</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {list.length > 0 && <p className="mg-cover__list">{list.join(' · ')}</p>}
      <p className="mg-cover__sign">{author}</p>
    </>
  );
  return (
    <div className={`mg-cover mg-cover--${style.toLowerCase()}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="mg-cover__bg" src={background} alt="" loading="lazy" />
      <div className="mg-cover__top">
        <span>{kicker}</span>
        <span>{tc('appName')}</span>
      </div>
      {style === 'GLASS' ? <div className="mg-cover__glass">{data}</div> : <div className="mg-cover__bottom">{data}</div>}
    </div>
  );
}
