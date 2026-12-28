'use client';

import Link from '@/components/ui/Link';
import { usePathname } from 'next/navigation';
import { CalendarDays, CircleUserRound, ClipboardList, History, LayoutDashboard, ListChecks, MessageCircle, Users } from 'lucide-react';

const ICONS = [Users, ListChecks, CalendarDays, History, CircleUserRound];
/** Ícones por nome (o modo coach usa outros separadores). */
const NAMED = { today: LayoutDashboard, students: Users, programs: ClipboardList, inbox: MessageCircle, me: CircleUserRound } as const;
export type NavIcon = keyof typeof NAMED;

/** Navegação: Feed · Treinos · Hoje · Sessões · Eu (Hoje ao centro e página inicial; a biblioteca abre-se nos treinos). */
export function BodyNav({ label, items }: { label: string; items: { href: string; label: string; match: string[]; icon?: NavIcon; badge?: number }[] }) {
  const pathname = usePathname();
  // Sessão guiada: o ecrã é todo do treino (sair é o ✕ no topo).
  if (pathname === '/session') return null;
  // Publicação aberta: o campo de comentário fica no lugar da tab bar (R46).
  if (pathname.startsWith('/p/')) return null;
  const isActive = (match: string[]) =>
    // `/x$` = só a própria página (Hoje do coach não acende nas subpáginas).
    match.some((m) => (m === '/' ? pathname === '/' : m.endsWith('$') ? pathname === m.slice(0, -1) : pathname === m || pathname.startsWith(`${m}/`)));
  return (
    <nav className="mg-body-nav" aria-label={label} data-tour="nav">
      {items.map((item, i) => {
        const Icon = item.icon ? NAMED[item.icon] : (ICONS[i] ?? ListChecks);
        const active = isActive(item.match);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={active ? 'mg-body-nav__item mg-body-nav__item--active' : 'mg-body-nav__item'}
            aria-current={active ? 'page' : undefined}
            data-tour={`nav:${item.href}`}
          >
            <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
            {!!item.badge && <span className="mg-body-nav__badge">{item.badge > 99 ? '99+' : item.badge}</span>}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
