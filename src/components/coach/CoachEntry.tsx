import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ChevronRight, ShieldCheck } from 'lucide-react';
import { db } from '@/lib/db';
import { getCoachContext } from '@/lib/coach/server';
import { anamnesisState } from '@/lib/coach/anamnesis';
import { Avatar } from '@/components/social/Avatar';
import { EndLinkButton } from './EndLinkButton';

/**
 * No Eu: «Área do coach» para quem é coach (com o módulo visível) e «O meu coach» para quem tem vínculo ativo,
 * com «Terminar ligação». Com o módulo visível e sem coach, o atalho «Tenho um código».
 */
export async function CoachEntry({ userId }: { userId: string }) {
  const ctx = await getCoachContext(userId);
  if (!ctx.visible && !ctx.studentLink) return null;
  const t = await getTranslations('coach.entry');
  const coach = ctx.studentLink
    ? await db.user.findUnique({
        where: { id: ctx.studentLink.coachId },
        select: { name: true, socialProfile: { select: { displayName: true, avatarUrl: true } }, coachProfile: { select: { status: true } } },
      })
    : null;
  const coachName = coach?.socialProfile?.displayName || coach?.name || '—';
  const anamnesis = ctx.studentLink
    ? anamnesisState(await db.coachAnamnesis.findUnique({ where: { userId }, select: { completedAt: true, updateRequestedAt: true } }))
    : 'done';
  return (
    <div className="mg-coach-entry">
      {ctx.profile && ctx.visible && (
        <Link href="/coach" className="mg-coach-entry__row">
          <span className="mg-coach-entry__title">{t('area')}</span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      )}
      {ctx.studentLink && coach && (
        <div className="mg-coach-entry__mine">
          <Avatar name={coachName} url={coach.socialProfile?.avatarUrl ?? null} size={44} />
          <div className="mg-coach-entry__who">
            <span className="mg-coach-entry__label">{t('myCoach')}</span>
            <span className="mg-coach-entry__title">
              {coachName}{' '}
              {coach.coachProfile?.status === 'VERIFIED' && (
                <span className="mg-coach-badge">
                  <ShieldCheck size={12} aria-hidden="true" /> {t('verified')}
                </span>
              )}
            </span>
          </div>
          <EndLinkButton linkId={ctx.studentLink.id} side="student" name={coachName} />
        </div>
      )}
      {ctx.studentLink && anamnesis !== 'done' && (
        <Link href="/anamnesis" className="mg-coach-entry__row mg-coach-entry__row--todo">
          <span className="mg-coach-entry__title">{anamnesis === 'requested' ? t('anamnesisUpdate', { name: coachName }) : t('anamnesis', { name: coachName })}</span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      )}
      {!ctx.studentLink && !ctx.profile && ctx.visible && (
        <Link href="/c" className="mg-coach-entry__row">
          <span className="mg-coach-entry__title">{t('haveCode')}</span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
