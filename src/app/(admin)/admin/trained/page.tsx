import Link from '@/components/ui/Link';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/admin';
import { friendIds } from '@/lib/social/server';
import { GlassCard } from '@/components/ui/GlassCard';
import { BodyHeader } from '@/components/body/BodyHeader';

const HOURS = 48;

/**
 * Quem treinou nas últimas 48 horas (sessões terminadas com séries), para dar os parabéns a partir daqui: o link abre
 * a mesma página do aviso «Fulana treinou» (`/cheer/[sessão]`). Só dá para os amigos de quem está no admin.
 */
export default async function AdminTrainedPage() {
  const { userId } = await requireAdmin();
  const since = new Date(Date.now() - HOURS * 3_600_000);
  const [sessions, friends] = await Promise.all([
    db.fitnessSession.findMany({
      where: { endedAt: { gte: since }, sets: { some: {} }, user: { isBot: false } },
      orderBy: { endedAt: 'desc' },
      take: 100,
      select: {
        id: true,
        userId: true,
        endedAt: true,
        workout: { select: { name: true } },
        _count: { select: { sets: true, cheers: true } },
        cheers: { where: { fromUserId: userId }, select: { id: true } },
        user: { select: { name: true, socialProfile: { select: { handle: true, displayName: true } } } },
      },
    }),
    friendIds(userId),
  ]);
  const when = (d: Date) => d.toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon', weekday: 'short', hour: '2-digit', minute: '2-digit' });

  return (
    <>
      <BodyHeader title="Quem treinou" backHref="/admin/users" backLabel="Pessoas" />
      <GlassCard title={`Últimas ${HOURS} horas`}>
        <p className="mg-admin__note">
          Treinos terminados com séries (sem bots). «Parabéns» abre a mesma página do aviso: confetes e +5 XP ao amigo. Só para amigos teus.
        </p>
        {!sessions.length ? (
          <p className="mg-admin__note">Ninguém treinou nas últimas {HOURS} horas.</p>
        ) : (
          <ul className="mg-program-list">
            {sessions.map((s) => {
              const prof = s.user.socialProfile;
              const action =
                s.userId === userId ? (
                  <span className="mg-admin__note">o teu</span>
                ) : s.cheers.length ? (
                  <span className="mg-admin__note">✓ já deste</span>
                ) : friends.has(s.userId) && prof ? (
                  <Link href={`/cheer/${s.id}`} className="mg-btn mg-btn--primary">
                    🎉 Parabéns
                  </Link>
                ) : (
                  <span className="mg-admin__note">não é teu amigo</span>
                );
              return (
                <li key={s.id} className="mg-program-row">
                  <span className="mg-program-row__text">
                    <span className="mg-program-row__name">{prof?.displayName ?? s.user.name}</span>
                    <span className="mg-program-row__meta" style={{ whiteSpace: 'normal' }}>
                      {s.workout?.name ?? 'Treino livre'} · {s._count.sets} séries · {when(s.endedAt!)}
                      {s._count.cheers ? ` · ${s._count.cheers} parabéns` : ''}
                    </span>
                  </span>
                  {action}
                </li>
              );
            })}
          </ul>
        )}
      </GlassCard>
    </>
  );
}
