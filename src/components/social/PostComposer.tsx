'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createPost } from '@/actions/social';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { PhotoPicker } from './PhotoPicker';
import { Activity, Award, CalendarDays, ChevronLeft, Dumbbell } from 'lucide-react';
import type { WorkoutSnapshot } from '@/lib/social/rules';
import { allowedStyles, initialStyle, type PostStyle } from '@/lib/social/styles';
import { previewAttachment } from '@/actions/social';
import { PostMedia } from './PostMedia';
import { StyleThumb } from './StyleThumb';

export interface ShareOption {
  value: string; // "session:<id>" | "activity:<id>" | "day:<data>" | "badge:<id>" | "level" | "tier:<id>" | "league:<domingo>"
  label: string;
  /** Grupo na lista (treinos, dias, conquistas). */
  group: 'workouts' | 'days' | 'achievements';
  /** R47: a linha de baixo («Hoje, 18 séries», «Ontem, 0,7 km»). */
  detail?: string;
}

const GROUPS = ['workouts', 'days', 'achievements'] as const;
const SHOWN = 3;

/**
 * Escrever um post, em dois passos (R47). 1: fotos (até 4; a primeira é a capa), o que partilhar em linhas à vista
 * (Treinos, Dias, Conquistas, com «Ver mais»), texto e quem vê. 2 (só com foto e anexo): a publicação tal como vai sair
 * e os estilos para escolher. Voltar ao passo 1 não perde nada. Sem foto ou sem anexo, o passo 1 publica logo.
 */
export function PostComposer({
  userId,
  options,
  initialAttach = '',
  lastStyle = null,
  author = '',
  locale = 'pt-PT',
}: {
  userId: string;
  options: ShareOption[];
  initialAttach?: string;
  /** O último estilo que a pessoa usou (abre nele). */
  lastStyle?: PostStyle | null;
  author?: string;
  locale?: string;
}) {
  const t = useTranslations('social.composer');
  const te = useTranslations();
  const router = useRouter();
  const [text, setText] = useState('');
  const [attach, setAttach] = useState(initialAttach);
  const [visibility, setVisibility] = useState<'PUBLIC' | 'FRIENDS'>('FRIENDS');
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [group, setGroup] = useState<(typeof GROUPS)[number]>(
    options.find((o) => o.value === initialAttach)?.group ?? GROUPS.find((g) => options.some((o) => o.group === g)) ?? 'workouts',
  );
  const [more, setMore] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  // Passo 2: o retrato do anexo (o mesmo que a publicação guarda), o estilo escolhido e o que apareceu escolhido.
  const [snap, setSnap] = useState<{ attach: string; workout: WorkoutSnapshot } | null>(null);
  const [style, setStyle] = useState<PostStyle | null>(null);
  const [shown, setShown] = useState<PostStyle | null>(null);
  const [loadingPreview, startPreview] = useTransition();
  const styled = images.length > 0 && !!attach;

  const toStyle = () =>
    startPreview(async () => {
      const workout = snap?.attach === attach ? snap.workout : await previewAttachment(attach);
      if (!workout) return setError(te('social.errors.post'));
      setSnap({ attach, workout });
      // O estilo que aparece escolhido: o que já estava (voltar atrás não perde), o último usado ou o 1.º da ordem.
      const first = style && allowedStyles(workout).includes(style) ? style : initialStyle(userId, lastStyle, workout);
      setStyle(first);
      if (!shown || !allowedStyles(workout).includes(shown)) setShown(first);
      setError(null);
      setStep(2);
      window.scrollTo({ top: 0 });
    });

  const publish = () =>
    start(async () => {
      const [kind, id] = attach.split(':');
      const withStyle = styled && step === 2 && !!style;
      const res = await createPost({
        text,
        visibility,
        images,
        sessionId: kind === 'session' ? id : null,
        activityId: kind === 'activity' ? id : null,
        attach: attach && kind !== 'session' && kind !== 'activity' ? attach : null,
        carousel: withStyle ? style !== 'SEPARATE' : false,
        style: withStyle ? style : null,
        styleShown: withStyle ? shown : null,
      });
      if (!res.ok) return setError(te(res.error));
      setText('');
      setAttach('');
      setImages([]);
      setError(null);
      router.replace('/feed');
      router.refresh();
    });

  const errorBox = error && (
    <p className="mg-set-input__error" role="alert">
      {error}
    </p>
  );

  if (step === 2 && snap && style) {
    const list = allowedStyles(snap.workout);
    return (
      <section className="mg-composer mg-composer--style" aria-labelledby="composer-style">
        <div className="mg-composer__step-head">
          <button type="button" className="mg-composer__back" onClick={() => setStep(1)} aria-label={t('back')}>
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
          <h2 id="composer-style" className="mg-composer__step-title">
            {t('styleTitle')}
          </h2>
        </div>
        <div className="mg-composer__preview">
          <PostMedia style={style} images={images} workout={snap.workout} locale={locale} author={author} />
          {text.trim() && <p className="mg-composer__preview-text">{text}</p>}
        </div>
        <div className="mg-styles" role="radiogroup" aria-label={t('styleTitle')}>
          {list.map((s) => (
            <button key={s} type="button" role="radio" aria-checked={style === s} className={`mg-style${style === s ? ' mg-style--on' : ''}`} onClick={() => setStyle(s)}>
              <span className="mg-style__box" aria-hidden="true">
                <StyleThumb style={s} image={images[0]!} workout={snap.workout} locale={locale} author={author} />
              </span>
              <span className="mg-style__name">{t(`styles.${s}`)}</span>
            </button>
          ))}
        </div>
        <p className="mg-composer__hint">{t('storySame')}</p>
        {errorBox}
        <Button block loading={pending} disabled={uploading} onClick={publish}>
          {t('publish')}
        </Button>
      </section>
    );
  }

  const inGroup = options.filter((o) => o.group === group);
  // A linha escolhida fica sempre à vista, mesmo para lá das três primeiras.
  const visible = more ? inGroup : inGroup.filter((o, i) => i < SHOWN || o.value === attach);
  const Icon = (o: ShareOption) => (o.group === 'days' ? CalendarDays : o.group === 'achievements' ? Award : o.value.startsWith('activity:') ? Activity : Dumbbell);
  return (
    <section className="mg-composer" aria-label={t('title')}>
      <div className="mg-composer__block">
        <h2 className="mg-composer__label">{t('photos')}</h2>
        <PhotoPicker userId={userId} value={images} onChange={setImages} onBusy={setUploading} />
      </div>
      {options.length > 0 && (
        <div className="mg-composer__block">
          <h2 className="mg-composer__label">{t('attach')}</h2>
          <SegmentedControl
            name="share-group"
            legend={t('attach')}
            hideLegend
            className="mg-segmented--fit"
            value={group}
            onChange={(g) => {
              setGroup(g);
              setMore(false);
            }}
            options={GROUPS.filter((g) => options.some((o) => o.group === g)).map((g) => ({ value: g, label: t(`tabs.${g}`) }))}
          />
          <div className="mg-composer__picks" role="radiogroup" aria-label={t(`groups.${group}`)}>
            {visible.map((o) => {
              const I = Icon(o);
              const on = attach === o.value;
              return (
                <button key={o.value} type="button" role="radio" aria-checked={on} className={`mg-pick${on ? ' mg-pick--on' : ''}`} onClick={() => setAttach(on ? '' : o.value)}>
                  <span className="mg-pick__icon" aria-hidden="true">
                    <I size={20} strokeWidth={1.75} />
                  </span>
                  <span className="mg-pick__text">
                    <span className="mg-pick__name">{o.label}</span>
                    {o.detail && <span className="mg-pick__detail">{o.detail}</span>}
                  </span>
                  <span className="mg-pick__check" aria-hidden="true" />
                </button>
              );
            })}
          </div>
          {inGroup.length > visible.length && (
            <button type="button" className="mg-composer__more" onClick={() => setMore(true)}>
              {t('seeMore')}
            </button>
          )}
        </div>
      )}
      <label className="mg-composer__field">
        <span className="mg-composer__label">{t('text')}</span>
        <textarea className="mg-input mg-composer__text" rows={3} maxLength={2000} placeholder={t('placeholder')} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <SegmentedControl
        name="visibility"
        legend={t('visibility')}
        className="mg-composer__who"
        value={visibility}
        onChange={(v) => setVisibility(v as 'PUBLIC' | 'FRIENDS')}
        options={[
          { value: 'FRIENDS', label: t('friends') },
          { value: 'PUBLIC', label: t('public') },
        ]}
      />
      {errorBox}
      {styled ? (
        <Button block loading={loadingPreview} disabled={uploading} onClick={toStyle}>
          {t('chooseStyle')}
        </Button>
      ) : (
        <Button block loading={pending} disabled={uploading || (!text.trim() && !attach && !images.length)} onClick={publish}>
          {t('publish')}
        </Button>
      )}
    </section>
  );
}
