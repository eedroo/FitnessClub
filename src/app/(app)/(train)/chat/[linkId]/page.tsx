import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { bodyPage } from '@/lib/fitness/page';
import { chatAccess, chatMessages } from '@/lib/coach/chat';
import { displayName } from '@/lib/coach/notify';
import { getConfig } from '@/lib/config/server';
import Link from '@/components/ui/Link';
import { db } from '@/lib/db';
import { BodyHeader } from '@/components/body/BodyHeader';
import { Avatar } from '@/components/social/Avatar';
import { CoachChat } from '@/components/coach/CoachChat';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.chat');
  return { title: t('title') };
}

/** Chat 1:1 do vínculo (coach e aluno). Depois do fim, arquivo só de leitura para os dois. */
export default async function ChatPage({ params }: { params: { linkId: string } }) {
  const { userId } = await bodyPage();
  const access = await chatAccess(userId, params.linkId.slice(0, 40));
  if (!access) notFound();
  const [t, name, messages, cfg, people] = await Promise.all([
    getTranslations('coach.chat'),
    displayName(access.otherId),
    chatMessages(userId, access.link.id),
    getConfig(),
    db.user.findMany({ where: { id: { in: [userId, access.otherId] } }, select: { id: true, timezone: true, socialProfile: { select: { avatarUrl: true } } } }),
  ]);
  const tz = people.find((p) => p.id === userId)?.timezone ?? 'UTC';
  const avatar = people.find((p) => p.id === access.otherId)?.socialProfile?.avatarUrl ?? null;
  // R65: atalho no topo: a ficha do aluno para o coach (só com o vínculo ativo), o perfil do coach para o aluno.
  const shortcut = access.isCoach ? (access.canWrite ? `/coach/students/${access.otherId}` : null) : `/coaches/${access.otherId}`;
  const back = access.isCoach && access.canWrite ? `/coach/students/${access.otherId}` : access.isCoach ? '/coach/students' : '/corpo';
  return (
    <>
      <BodyHeader
        title={name}
        backHref={back}
        backLabel={t('back')}
        actions={
          shortcut ? (
            <Link href={shortcut} className="mg-chat__who" aria-label={access.isCoach ? t('openFile', { name }) : t('openProfile', { name })}>
              <Avatar name={name} url={avatar} size={36} />
            </Link>
          ) : undefined
        }
      />
      <div className="mg-body-shell__main">
        <CoachChat linkId={access.link.id} userId={userId} initial={messages} canWrite={access.canWrite} pollSec={cfg.coach.chatPollSec} otherName={name} tz={tz} />
      </div>
    </>
  );
}
