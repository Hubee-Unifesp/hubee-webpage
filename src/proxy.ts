import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { safeRedirectPath, withRedirect } from '@/lib/auth/redirect';

const AUTH_ROUTES = ['/login', '/cadastro'];

const PROTECTED_ROUTE_PREFIXES = [
  '/carrinho',
  '/checkout',
  '/conta',
  '/meus-eventos',
  '/meus-ingressos',
  '/minha-organizacao',
  '/notificacoes',
  '/organizacoes/nova',
];

function matchesRoutePrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function proxy(request: NextRequest) {
  const token = request.cookies.get('token')?.value;
  const { pathname } = request.nextUrl;

  const isAuthRoute = AUTH_ROUTES.includes(pathname);
  const isProtectedRoute = PROTECTED_ROUTE_PREFIXES.some((prefix) =>
    matchesRoutePrefix(pathname, prefix),
  );

  if (!token && isProtectedRoute) {
    const destination = `${pathname}${request.nextUrl.search}`;
    return NextResponse.redirect(new URL(withRedirect('/login', destination), request.url));
  }

  if (token && isAuthRoute) {
    const destination = safeRedirectPath(request.nextUrl.searchParams.get('redirect')) ?? '/';
    return NextResponse.redirect(new URL(destination, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)'],
};
