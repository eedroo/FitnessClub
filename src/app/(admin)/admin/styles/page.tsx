import { BodyHeader } from '@/components/body/BodyHeader';
import { AdminStyles } from '@/components/admin/AdminStyles';

/** R83 — Estilos de publicação (R47), que antes vinham no fim das métricas: agora com página própria em Mais. */
export default function AdminStylesPage() {
  return (
    <>
      <BodyHeader title="Estilos de publicação" backHref="/admin/more" backLabel="Mais" />
      <AdminStyles />
    </>
  );
}
