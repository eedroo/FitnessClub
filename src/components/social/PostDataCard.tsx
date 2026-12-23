import { useTranslations } from 'next-intl';
import type { WorkoutSnapshot } from '@/lib/social/rules';
import { editorialContent } from '@/lib/social/editorial';

/**
 * Publicação sem foto com treino, atividade ou dia (R46): os dados ocupam o lugar da foto, num cartão azul-aço — a
 * etiqueta, o título grande, os números e a lista de exercícios (o mesmo conteúdo do slide editorial). As conquistas
 * sem foto continuam com a arte do emblema (`WorkoutAttachment`).
 */
export function PostDataCard({ workout, locale }: { workout: WorkoutSnapshot; locale: string }) {
  const t = useTranslations('social.editorial');
  const tw = useTranslations('social.workout');
  const ta = useTranslations('activities');
  const tg = useTranslations('game');
  const tr = useTranslations('ranking');
  const { kicker, title, stats, list } = editorialContent(workout, locale, { t, tw, ta, tg, tr });
  return (
    <div className="mg-post-data">
      <p className="mg-post-data__kicker">{kicker}</p>
      <p className="mg-post-data__title">{title}</p>
      {stats.length > 0 && (
        <dl className="mg-post-data__stats">
          {stats.map((s) => (
            <div key={s.label} className="mg-post-data__stat">
              <dt>{s.label}</dt>
              <dd>
                {s.value}
                {s.unit && <span className="mg-post-data__unit"> {s.unit}</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {list.length > 0 && <p className="mg-post-data__list">{list.join(' · ')}</p>}
    </div>
  );
}
