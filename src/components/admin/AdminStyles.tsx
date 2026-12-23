import { db } from '@/lib/db';
import { countStyles, type PostStyle } from '@/lib/social/styles';
import { GlassCard } from '@/components/ui/GlassCard';

const LABEL: Record<PostStyle, string> = { CLASSIC: 'Clássico', FOOTER: 'Rodapé', NUMBER: 'Número', GLASS: 'Vidro', SEPARATE: 'Separado' };

/**
 * «Estilos de publicação» (R47): últimos 30 dias, só publicações novas com foto e anexo (com o estilo que apareceu
 * escolhido guardado), sem bots. Publicações e pessoas diferentes por estilo e quantas trocaram o estilo inicial. Só
 * totais; uma consulta leve (colunas mínimas).
 */
export async function AdminStyles() {
  const since = new Date(Date.now() - 30 * 86_400_000);
  const rows = await db.post.findMany({
    where: { createdAt: { gte: since }, styleShown: { not: null }, author: { isBot: false } },
    // `styleShown` só é gravado com fotos e anexo (createPost), por isso o anexo não precisa de ser lido.
    select: { authorId: true, style: true, styleShown: true, images: true },
  });
  const s = countStyles(rows.map((r) => ({ authorId: r.authorId, style: r.style, styleShown: r.styleShown, images: r.images.length, hasWorkout: true, isBot: false })));
  const n = (v: number) => v.toLocaleString('pt-PT');
  return (
    <GlassCard title="Estilos de publicação">
      <p className="mg-admin__note">Últimos 30 dias, sem bots.</p>
      {s.total === 0 ? (
        <p className="mg-admin__note">Ainda não há publicações com foto e treino nesta versão.</p>
      ) : (
        <>
          <ul className="mg-admin-styles">
            {s.rows.map((r) => {
              const pct = Math.round((r.posts / s.total) * 100);
              return (
                <li key={r.style} className="mg-admin-styles__row">
                  <div className="mg-admin-styles__head">
                    <span>{LABEL[r.style]}</span>
                    <span className="mg-admin-styles__nums">
                      <b>{pct}%</b> {n(r.posts)} {r.posts === 1 ? 'publicação' : 'publicações'}, {n(r.people)} {r.people === 1 ? 'pessoa' : 'pessoas'}
                    </span>
                  </div>
                  <div className="mg-admin-styles__bar" aria-hidden="true">
                    <i style={{ width: `${pct}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mg-admin__note">
            {n(s.total)} {s.total === 1 ? 'publicação' : 'publicações'} com foto e treino. Em {n(s.switched)}, a pessoa trocou o estilo que apareceu primeiro.
          </p>
        </>
      )}
    </GlassCard>
  );
}
