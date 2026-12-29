import { requireAdmin } from '@/lib/admin';
import { db } from '@/lib/db';
import { Flag } from 'lucide-react';
import { AdminReportHandle } from '@/components/admin/AdminReportHandle';
import { isRule, isSuspended, SELF_HARM } from '@/lib/moderation/rules';
import { agoLabel } from '@/lib/admin/home';
import { BodyHeader } from '@/components/body/BodyHeader';

const REASON: Record<string, string> = {
  spam: 'Spam',
  harassment: 'Assédio',
  hate: 'Ódio',
  nudity: 'Nudez',
  violence: 'Violência',
  self_harm: 'Auto-lesão',
  misinformation: 'Desinformação',
  other: 'Outro',
};

const MEASURE: Record<string, string> = { HIDE: 'escondido', HIDE_WARN: 'escondido e avisado', SUSPEND: 'suspensão', UNSUSPEND: 'suspensão levantada', CONTACT: 'contactada' };
const TARGET: Record<string, string> = { POST: 'Publicação', COMMENT: 'Comentário', USER: 'Perfil', COACH_MESSAGE: 'Mensagem no chat do coach' };

/**
 * Denúncias abertas da comunidade (R85): uma por conteúdo, com quantas denúncias tem e as medidas que já houve com a
 * pessoa. Quem denuncia nunca aparece. Na auto-lesão, contactar a pessoa vem primeiro.
 */
export default async function AdminReportsPage() {
  await requireAdmin();
  const now = new Date();
  const open = await db.report.findMany({ where: { resolvedAt: null }, orderBy: { createdAt: 'asc' }, take: 300 });
  // Uma entrada por conteúdo: a denúncia mais antiga trata todas as do mesmo conteúdo.
  const groups = new Map<string, typeof open>();
  for (const r of open) groups.set(`${r.target}:${r.targetId}`, [...(groups.get(`${r.target}:${r.targetId}`) ?? []), r]);
  // Auto-lesão primeiro (contactar a pessoa com cuidado não pode esperar); depois, da mais antiga para a mais recente.
  const careFirst = (g: typeof open) => (g.some((x) => x.reason === SELF_HARM) ? 0 : 1);
  const reports = [...groups.values()].sort((a, b) => careFirst(a) - careFirst(b)).map((g) => g[0]!).slice(0, 100);
  const postIds = reports.filter((r) => r.target === 'POST').map((r) => r.targetId);
  const commentIds = reports.filter((r) => r.target === 'COMMENT').map((r) => r.targetId);
  const userIds = reports.filter((r) => r.target === 'USER').map((r) => r.targetId);
  const messageIds = reports.filter((r) => r.target === 'COACH_MESSAGE').map((r) => r.targetId);
  const [posts, comments, users, messages] = await Promise.all([
    db.post.findMany({ where: { id: { in: postIds } }, select: { id: true, text: true, hiddenAt: true, authorId: true, author: { select: { socialProfile: { select: { handle: true } } } } } }),
    db.postComment.findMany({ where: { id: { in: commentIds } }, select: { id: true, text: true, hiddenAt: true, authorId: true, author: { select: { socialProfile: { select: { handle: true } } } } } }),
    db.socialProfile.findMany({ where: { userId: { in: userIds } }, select: { userId: true, handle: true, displayName: true, bio: true } }),
    // Chat do Módulo Coach: só a mensagem denunciada (sem o resto da conversa).
    db.coachMessage.findMany({ where: { id: { in: messageIds } }, select: { id: true, text: true, mediaId: true, hiddenAt: true, senderId: true } }),
  ]);
  const M = new Map(messages.map((m) => [m.id, m]));
  const P = new Map(posts.map((p) => [p.id, p]));
  const C = new Map(comments.map((c) => [c.id, c]));
  const U = new Map(users.map((u) => [u.userId, u]));
  const authorOf = (r: (typeof reports)[number]) =>
    r.target === 'USER' ? r.targetId : r.target === 'POST' ? P.get(r.targetId)?.authorId : r.target === 'COMMENT' ? C.get(r.targetId)?.authorId : M.get(r.targetId)?.senderId;
  const authors = [...new Set(reports.map(authorOf).filter((x): x is string => !!x))];
  const [measures, suspensions] = await Promise.all([
    db.moderationAction.findMany({ where: { userId: { in: authors }, kind: { not: 'DISMISS' } }, orderBy: { createdAt: 'desc' }, select: { userId: true, kind: true, createdAt: true } }),
    db.user.findMany({ where: { id: { in: authors } }, select: { id: true, communitySuspendedAt: true, communitySuspendedUntil: true } }),
  ]);
  return (
    <>
      <BodyHeader title="Denúncias" backHref="/admin/more" backLabel="Mais" />
      {!reports.length && <p className="mg-admin__note">Sem denúncias por ver.</p>}
      {reports.map((r) => {
        const all = groups.get(`${r.target}:${r.targetId}`)!;
        const reasons = [...new Set(all.map((x) => x.reason))];
        const selfHarm = reasons.includes(SELF_HARM);
        const item = r.target === 'POST' ? P.get(r.targetId) : r.target === 'COMMENT' ? C.get(r.targetId) : null;
        const msg = r.target === 'COACH_MESSAGE' ? M.get(r.targetId) : null;
        const user = r.target === 'USER' ? U.get(r.targetId) : null;
        const author = authorOf(r);
        const past = measures.filter((m) => m.userId === author);
        const sus = suspensions.find((x) => x.id === author);
        const handle = item?.author.socialProfile?.handle ?? user?.handle;
        const firstRule = reasons.find((x) => isRule(x));
        return (
          <article key={r.id} className={selfHarm ? 'mg-admin-report mg-admin-report--care' : 'mg-admin-report'}>
            <div className="mg-admin-report__head">
              <span className="mg-admin-report__reason">
                <Flag size={14} aria-hidden /> {reasons.map((x) => REASON[x] ?? x).join(', ')}
              </span>
              <span className="mg-admin-report__when">{agoLabel(r.createdAt, now)}</span>
            </div>
            <h2 className="mg-admin-report__title">
              {TARGET[r.target]}
              {handle ? ` de @${handle}` : ''}
            </h2>
            {item && <p className="mg-admin-report__text">{item.text ?? '(sem texto: treino partilhado)'}</p>}
            {user && (
              <p className="mg-admin-report__text">
                {user.displayName}
                {user.bio ? ` · ${user.bio}` : ''}
              </p>
            )}
            {msg && <p className="mg-admin-report__text">{msg.text ?? '(foto)'}{msg.mediaId && msg.text ? ' · com foto' : ''}</p>}
            {!item && !user && !msg && <p className="mg-admin-report__text">O conteúdo já foi apagado.</p>}
            <p className="mg-admin-report__meta">
              {all.length === 1 ? '1 denúncia' : `${all.length} denúncias`}.{' '}
              {past.length
                ? `Já houve ${past.length === 1 ? '1 medida' : `${past.length} medidas`} com esta pessoa (${past.slice(0, 3).map((m) => MEASURE[m.kind]).join(', ')}).`
                : 'Primeira vez desta pessoa.'}
              {(item?.hiddenAt || msg?.hiddenAt) && ' Já está escondido.'}
              {sus && isSuspended(sus, now) && ' Está suspensa da comunidade.'}
            </p>
            {selfHarm && (
              <p className="mg-admin-report__care">
                Denúncia por auto-lesão. Primeiro, contacta a pessoa com cuidado e indica-lhe ajuda (em Portugal, SNS 24: 808 24 24 24; no
                Brasil, CVV: 188). Não escondas nem suspendas sem falar com ela.
              </p>
            )}
            <AdminReportHandle reportId={r.id} isProfile={r.target === 'USER'} selfHarm={selfHarm} defaultRule={firstRule && isRule(firstRule) ? firstRule : 'other'} />
          </article>
        );
      })}
    </>
  );
}
