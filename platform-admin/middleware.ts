import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE, readToken } from '@/lib/token';

/**
 * Nothing in the console is public except the sign-in form. This checks the
 * cookie's signature only; pages and routes re-check the account itself.
 */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === '/login' || pathname === '/api/login') return NextResponse.next();

  if (await readToken(req.cookies.get(COOKIE)?.value)) return NextResponse.next();

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ message: 'Your session ended. Sign in again.' }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = '';
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg).*)'],
};
