import { getTranslations } from 'next-intl/server';
import { ShieldCheck } from 'lucide-react';
import { Avatar } from '@/components/social/Avatar';

export interface CoachProfileData {
  name: string;
  avatarUrl: string | null;
  verified: boolean;
  bio: string | null;
  gallery: string[];
}

/** Perfil de coach: foto, nome, selo, bio e galeria (até 4 fotos, plano pago). Também no ecrã do convite. */
export async function CoachProfileView({ coach }: { coach: CoachProfileData }) {
  const t = await getTranslations('coach.profile');
  return (
    <section className="mg-coach-profile">
      <div className="mg-coach-consent__head">
        <Avatar name={coach.name} url={coach.avatarUrl} size={88} />
        <h2 className="mg-coach-consent__name">{coach.name}</h2>
        {coach.verified && (
          <span className="mg-coach-badge">
            <ShieldCheck size={14} aria-hidden="true" /> {t('verified')}
          </span>
        )}
      </div>
      {coach.bio ? <p className="mg-coach-profile__bio">{coach.bio}</p> : <p className="mg-coach-hint">{t('noBio')}</p>}
      {coach.gallery.length > 0 && (
        <div className="mg-coach-profile__gallery" aria-label={t('gallery')}>
          {coach.gallery.map((url) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={url} src={url} alt="" loading="lazy" decoding="async" className="mg-coach-profile__photo" />
          ))}
        </div>
      )}
    </section>
  );
}
