import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { bodyPage } from '@/lib/fitness/page';
import { chatAccess, chatMessages } from '@/lib/coach/chat';
import { displayName } from '@/lib/coach/notify';
import { getConfig } from '@/lib/config/server';
import { BodyHeader } from '@/components/body/BodyHeader';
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
  const [t, name, messages, cfg] = await Promise.all([getTranslations('coach.chat'), displayName(access.otherId), chatMessages(userId, access.link.id), getConfig()]);
  const back = access.isCoach && access.canWrite ? `/coach/students/${access.otherId}` : access.isCoach ? '/coach/students' : '/corpo';
  return (
    <>
      <BodyHeader title={name} backHref={back} backLabel={t('back')} />
      <div className="mg-body-shell__main">
        <CoachChat linkId={access.link.id} userId={userId} initial={messages} canWrite={access.canWrite} pollSec={cfg.coach.chatPollSec} otherName={name} />
      </div>
    </>
  );
}
