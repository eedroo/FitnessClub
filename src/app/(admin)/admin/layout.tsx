import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { auth } from '@/auth';
import { requireAdmin } from '@/lib/admin';
import { AmbientBackground } from '@/components/shell/AmbientBackground';
import { ThemeSync } from '@/components/providers/ThemeSync';
import { AdminNav } from '@/components/admin/AdminNav';
import { adminQueue } from '@/lib/admin/server';
import { queueRows } from '@/lib/admin/home';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Administração', robots: { index: false, follow: false } };

/** Área de administração: só para ADMIN_EMAILS; para os outros, 404. R83: cinco separadores (em baixo; ao lado no computador). */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  const [session, queue] = await Promise.all([auth(), adminQueue()]);
  const pending = queueRows(queue, new Date()).reduce((n, r) => n + r.count, 0);
  return (
    <>
      <AmbientBackground />
      <ThemeSync theme={session!.user.theme} />
      <div className="mg-admin-shell">
        <AdminNav pending={pending} />
        <main id="main" className="mg-admin">
          {children}
        </main>
      </div>
    </>
  );
}
