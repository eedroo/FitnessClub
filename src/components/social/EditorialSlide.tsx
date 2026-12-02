import Image from 'next/image';
import { useTranslations } from 'next-intl';
import type { WorkoutSnapshot } from '@/lib/social/rules';
import { editorialContent } from '@/lib/social/editorial';

/**
 * O slide editorial da publicação (com a primeira foto de fundo): o treino, o dia ou a conquista numa página de revista —
 * etiqueta pequena, título grande, números grandes em grelha e a assinatura do app em baixo. Cores invertidas do tema.
 */
export function EditorialSlide({
  workout,
  locale,
  author,
  background,
}: {
  workout: WorkoutSnapshot;
  locale: string;
  author: string;
  /** A foto da publicação como fundo (escurecida), com o texto por cima. */
  background?: string;
}) {
  const t = useTranslations('social.editorial');
  const tw = useTranslations('social.workout');
  const ta = useTranslations('activities');
  const tg = useTranslations('game');
  const tr = useTranslations('ranking');
  const tc = useTranslations('common');
  const { kicker, title, stats, list, art } = editorialContent(workout, locale, { t, tw, ta, tg, tr });

  return (
    <div className={`mg-editorial${art ? ' mg-editorial--art' : ''}${background ? ' mg-editorial--photo' : ''}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {background && <img className="mg-editorial__bg" src={background} alt="" loading="lazy" />}
      <p className="mg-editorial__kicker">{kicker}</p>
      {art && <Image className="mg-editorial__art" src={art} alt="" width={160} height={160} />}
      <h3 className="mg-editorial__title">{title}</h3>
      {stats.length > 0 && (
        <dl className="mg-editorial__stats">
          {stats.map((s) => (
            <div key={s.label} className="mg-editorial__stat">
              <dt>{s.label}</dt>
              <dd>
                {s.value}
                {s.unit && <span className="mg-editorial__unit"> {s.unit}</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {list.length > 0 && <p className="mg-editorial__list">{list.join(' · ')}</p>}
      <p className="mg-editorial__sign">
        {author} · {tc('appName')}
      </p>
    </div>
  );
}
