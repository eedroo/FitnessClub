'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Download, Share } from 'lucide-react';
import type { WorkoutSnapshot } from '@/lib/social/rules';
import { editorialContent } from '@/lib/social/editorial';
import { renderStory } from '@/lib/social/story';
import { Button } from '@/components/ui/Button';
import type { CoverStyle } from '@/lib/social/styles';

/**
 * "Story": gera a imagem vertical da publicação (o slide editorial com a 1.ª foto de fundo, ou a foto, ou o texto) e
 * abre a folha de partilha do telemóvel com ela — aí escolhe-se o Instagram › Story. A imagem é feita no aparelho.
 * Sem folha de partilha com ficheiros (ex.: computador), guarda a imagem. Só nas publicações da própria pessoa.
 */
export function StoryShare({
  workout,
  photo,
  text,
  author,
  locale,
  style = 'CLASSIC',
}: {
  workout: WorkoutSnapshot | null;
  photo: string | null;
  text: string | null;
  author: string;
  locale: string;
  /** R47: o estilo da publicação (no Separado e sem foto, o Clássico). */
  style?: CoverStyle;
}) {
  const t = useTranslations('social.story');
  const te = useTranslations('social.editorial');
  const tw = useTranslations('social.workout');
  const ta = useTranslations('activities');
  const tg = useTranslations('game');
  const tr = useTranslations('ranking');
  const tc = useTranslations('common');
  const ref = useRef<HTMLDialogElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'making' | 'ready' | 'error'>('idle');

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const open = async () => {
    ref.current?.showModal();
    if (file) return;
    setState('making');
    try {
      const content = workout ? editorialContent(workout, locale, { t: te, tw, ta, tg, tr }) : null;
      const blob = await renderStory({ content, text, photo, author, appName: tc('appName'), style });
      setFile(new File([blob], 'fitnessclub-story.png', { type: 'image/png' }));
      setPreview(URL.createObjectURL(blob));
      setState('ready');
    } catch {
      setState('error');
    }
  };

  const canShare = !!file && typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [file] });

  const share = async () => {
    if (!file) return;
    if (canShare) {
      // Tem de ser no toque (iOS): a imagem já está pronta.
      await navigator.share({ files: [file] }).catch(() => undefined);
      return;
    }
    const a = document.createElement('a');
    a.href = preview!;
    a.download = file.name;
    a.click();
  };

  return (
    <>
      <button type="button" className="mg-post__action mg-story__open" onClick={open} aria-label={t('open')}>
        <Share size={20} strokeWidth={1.75} aria-hidden="true" />
        <span>{t('short')}</span>
      </button>
      <dialog ref={ref} className="mg-story" aria-labelledby="story-title" onClick={(e) => e.target === ref.current && ref.current?.close()}>
        <h2 id="story-title" className="mg-story__title">
          {t('title')}
        </h2>
        <div className="mg-story__frame">
          {state === 'making' && <p className="mg-story__status">{t('making')}</p>}
          {state === 'error' && <p className="mg-story__status">{t('error')}</p>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {preview && <img className="mg-story__preview" src={preview} alt={t('previewAlt')} />}
        </div>
        <p className="mg-story__hint">{canShare ? t('hint') : t('hintSave')}</p>
        <div className="mg-story__actions">
          <Button variant="primary" block className="mg-story__btn" disabled={state !== 'ready'} onClick={share}>
            {canShare ? <Share size={18} aria-hidden="true" /> : <Download size={18} aria-hidden="true" />} {canShare ? t('share') : t('save')}
          </Button>
          <Button variant="ghost" block onClick={() => ref.current?.close()}>
            {t('close')}
          </Button>
        </div>
      </dialog>
    </>
  );
}
