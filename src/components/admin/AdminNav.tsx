'use client';

import Link from '@/components/ui/Link';
import { usePathname } from 'next/navigation';
import { BadgeCheck, Ellipsis, House, LogOut, Megaphone, Users } from 'lucide-react';
import { adminTabFor, type AdminTab } from '@/lib/admin/home';
import { AdminSwitchLink } from './AdminSwitchLink';

const TABS: { tab: AdminTab; href: string; label: string; Icon: typeof House }[] = [
  { tab: 'home', href: '/admin', label: 'Início', Icon: House },
  { tab: 'people', href: '/admin/users', label: 'Pessoas', Icon: Users },
  { tab: 'coaches', href: '/admin/coaches', label: 'Coaches', Icon: BadgeCheck },
  { tab: 'notices', href: '/admin/push', label: 'Avisos', Icon: Megaphone },
  { tab: 'more', href: '/admin/more', label: 'Mais', Icon: Ellipsis },
];

/**
 * R83 — Os cinco separadores da administração: em baixo, em cápsula de vidro, no telemóvel; na coluna da esquerda no
 * computador, com «Voltar à app» no fim. Os endereços antigos acendem o seu separador (`adminTabFor`). Só pt-PT.
 */
export function AdminNav({ pending = 0 }: { pending?: number }) {
  const active = adminTabFor(usePathname());
  return (
    <nav className="mg-body-nav mg-admin-nav" aria-label="Administração">
      <span className="mg-admin-nav__brand">Administração</span>
      {TABS.map(({ tab, href, label, Icon }) => (
        <Link
          key={tab}
          href={href}
          className={tab === active ? 'mg-body-nav__item mg-body-nav__item--active mg-admin-nav__item' : 'mg-body-nav__item mg-admin-nav__item'}
          aria-current={tab === active ? 'page' : undefined}
        >
          <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
          {tab === 'home' && pending > 0 && (
            <span className="mg-body-nav__badge" aria-label={`${pending} por tratar`}>
              {pending > 99 ? '99+' : pending}
            </span>
          )}
          {label}
        </Link>
      ))}
      <AdminSwitchLink to="app" className="mg-admin-nav__back">
        <LogOut size={20} strokeWidth={1.75} aria-hidden="true" />
        Voltar à app
      </AdminSwitchLink>
    </nav>
  );
}
