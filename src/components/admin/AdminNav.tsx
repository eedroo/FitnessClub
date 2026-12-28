'use client';

import Link from '@/components/ui/Link';
import { usePathname } from 'next/navigation';
import { AdminSwitchLink } from './AdminSwitchLink';

const LINKS = [
  { href: '/admin', label: 'Métricas' },
  { href: '/admin/users', label: 'Utilizadores' },
  { href: '/admin/trained', label: 'Quem treinou' },
  { href: '/admin/features', label: 'Funcionalidades' },
  { href: '/admin/coaches', label: 'Coaches' },
  { href: '/admin/push', label: 'Notificações' },
  { href: '/admin/ai', label: 'IA' },
  { href: '/admin/reports', label: 'Denúncias' },
  { href: '/admin/requests', label: 'Pedidos' },
  { href: '/admin/passwords', label: 'Palavras-passe' },
  { href: '/admin/bots', label: 'Bots' },
];

/** Navegação da área de administração (só PT-PT: área interna). */
export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav className="mg-admin-nav" aria-label="Administração">
      {LINKS.map((l) => {
        const active = l.href === '/admin' ? pathname === '/admin' : pathname.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={active ? 'mg-admin-nav__link mg-admin-nav__link--active' : 'mg-admin-nav__link'}
            aria-current={active ? 'page' : undefined}
          >
            {l.label}
          </Link>
        );
      })}
      <AdminSwitchLink to="app" className="mg-admin-nav__link">
        Voltar à app
      </AdminSwitchLink>
    </nav>
  );
}
