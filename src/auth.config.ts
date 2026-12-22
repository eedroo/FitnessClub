import type { NextAuthConfig } from 'next-auth';
import { NextResponse } from 'next/server';

/**
 * Config edge-safe (sem Prisma nem bcrypt) — usada pelo middleware.
 * `src/auth.ts` acrescenta o provider Credentials e o refresh do token a partir da DB.
 */

const AUTH_PAGES = ['/login', '/register'];
/** Convite de coach à espera (quem abriu o link antes de ter conta). */
export const INVITE_COOKIE = 'fc_coach_invite';
/** Convite para se tornar coach (`/coach-join/<token>`, R37), à espera de conta ou das boas-vindas. */
export const COACH_JOIN_COOKIE = 'fc_coach_join';
/** Páginas abertas com ou sem sessão (links dos emails e documentos legais). */
const PUBLIC_PAGES = ['/start', '/forgot-password', '/reset-password', '/verify-email', '/confirm-email-change', '/privacy', '/terms', '/goodbye', '/offline'];

export const authConfig = {
  trustHost: true,
  pages: { signIn: '/login' },
  session: { strategy: 'jwt' },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const user = auth?.user;
      const isAuthPage = AUTH_PAGES.includes(pathname);
      const isOnboarding = pathname === '/welcome' || pathname === '/coach-start';
      const hasInvite = !!request.cookies.get(INVITE_COOKIE)?.value;
      const isApi = pathname.startsWith('/api/');

      // O blog é público (captação), com sessão ou sem.
      if (PUBLIC_PAGES.includes(pathname) || pathname === '/blog' || pathname.startsWith('/blog/')) return true;

      // Convite de coach (/c/<token>) sem conta ou a meio das boas-vindas: guarda o convite num cookie. Sem conta, abre
      // primeiro o convite público (`/invite/<token>`: o coach e a animação), daí o registo e depois o arranque com
      // coach (`/coach-start`), em vez das boas-vindas do app.
      const invite = /^\/c\/([\w-]{10,80})$/.exec(pathname)?.[1];
      if (invite && (!user || !user.onboarded)) {
        const res = NextResponse.redirect(new URL(user ? '/coach-start' : `/invite/${invite}`, request.nextUrl));
        res.cookies.set(INVITE_COOKIE, invite, { path: '/', maxAge: 7 * 86400, sameSite: 'lax' });
        return res;
      }
      // Convite para se tornar coach: a página é pública (criar conta ou entrar). Sem conta ou a meio das boas-vindas,
      // guarda o convite num cookie; a página inicial volta a abri-lo depois (R37).
      const join = /^\/coach-join\/([\w-]{20,80})$/.exec(pathname)?.[1];
      if (join && (!user || !user.onboarded)) {
        const res = user ? NextResponse.redirect(new URL('/welcome', request.nextUrl)) : NextResponse.next();
        res.cookies.set(COACH_JOIN_COOKIE, join, { path: '/', maxAge: 14 * 86400, sameSite: 'lax' });
        return res;
      }
      const landing = /^\/invite\/([\w-]{10,80})$/.exec(pathname)?.[1];
      if (landing) {
        if (user) return NextResponse.redirect(new URL(`/c/${landing}`, request.nextUrl));
        const res = NextResponse.next();
        res.cookies.set(INVITE_COOKIE, landing, { path: '/', maxAge: 7 * 86400, sameSite: 'lax' });
        return res;
      }

      if (!user) {
        if (isAuthPage) return true;
        // Primeira visita (sem sessão) à raiz: a página de entrada em vez do login.
        if (pathname === '/') return NextResponse.redirect(new URL('/start', request.nextUrl));
        if (isApi) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
        return false; // → /login
      }

      if (!user.onboarded) {
        if (isApi) return true;
        // Com convite à espera, o arranque com coach substitui as boas-vindas (que só abrem se recusar o convite).
        if (hasInvite) return pathname === '/coach-start' ? true : NextResponse.redirect(new URL('/coach-start', request.nextUrl));
        if (isOnboarding) return true;
        return NextResponse.redirect(new URL('/welcome', request.nextUrl));
      }

      if (isAuthPage) {
        return NextResponse.redirect(new URL('/', request.nextUrl));
      }

      return true;
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.name = user.name ?? '';
        token.email = user.email ?? '';
        token.locale = user.locale ?? 'PT_PT';
        token.theme = user.theme ?? 'LIGHT';
        token.onboarded = user.onboarded ?? false;
      }
      return token;
    },
    session({ session, token }) {
      session.user = {
        ...session.user,
        id: token.id,
        name: token.name,
        email: token.email,
        locale: token.locale,
        theme: token.theme,
        onboarded: token.onboarded,
      };
      return session;
    },
  },
} satisfies NextAuthConfig;
