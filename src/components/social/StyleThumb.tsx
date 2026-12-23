import type { WorkoutSnapshot } from '@/lib/social/rules';
import type { PostStyle } from '@/lib/social/styles';
import { CoverSlide } from './CoverSlide';
import { SeparateData } from './PostMedia';

/**
 * Miniatura de um estilo no passo «Escolhe o estilo» (R47): a capa desenhada em tamanho real e reduzida, para ser igual
 * à publicação. No Separado, a foto limpa com os dados por baixo. Só decorativa (o nome do estilo vai no botão).
 */
export function StyleThumb({ style, image, workout, locale, author }: { style: PostStyle; image: string; workout: WorkoutSnapshot; locale: string; author: string }) {
  return (
    <span className="mg-style-thumb" {...({ inert: "" } as object)}>
      {style === 'SEPARATE' ? (
        <span className="mg-style-thumb__separate">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="mg-style-thumb__photo" src={image} alt="" />
          <SeparateData workout={workout} locale={locale} />
        </span>
      ) : (
        <CoverSlide style={style} workout={workout} locale={locale} author={author} background={image} />
      )}
    </span>
  );
}
