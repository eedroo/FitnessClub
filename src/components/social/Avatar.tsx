import Image from 'next/image';
import { initials } from '@/lib/social/rules';
import { AVATAR_FRAME_ART, avatarFrame, avatarFrameArt } from '@/lib/gamification/art';

/** Avatar: a foto de perfil, ou as iniciais num círculo grafite. Com `level`, leva a moldura da faixa do nível. */
export function Avatar({ name, url = null, size = 40, level }: { name: string; url?: string | null; size?: number; level?: number }) {
  const inner = url ? (
    <Image className="mg-avatar mg-avatar--photo" src={url} alt="" width={size} height={size} style={{ width: size, height: size }} />
  ) : (
    <span className="mg-avatar" style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }} aria-hidden="true">
      {initials(name)}
    </span>
  );
  if (!level) return inner;
  const frame = avatarFrame(level);
  return (
    <span className={`mg-avatar-frame mg-avatar-frame--${frame}`} style={{ width: size, height: size }}>
      {inner}
      {AVATAR_FRAME_ART && <Image className="mg-avatar-frame__art" src={avatarFrameArt(frame)} alt="" width={size * 1.3} height={size * 1.3} />}
      {size >= 36 && (
        <span className="mg-avatar-frame__level" aria-hidden="true">
          {level}
        </span>
      )}
    </span>
  );
}
