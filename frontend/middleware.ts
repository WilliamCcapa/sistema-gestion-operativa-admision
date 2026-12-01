import { NextResponse, type NextRequest } from 'next/server';

// Solo revisa que exista la cookie de sesión. La validación real la hace la API.
export function middleware(req: NextRequest) {
  const tieneSesion = Boolean(req.cookies.get('token')?.value);
  const { pathname } = req.nextUrl;
  if (pathname.startsWith('/login')) {
    return tieneSesion ? NextResponse.redirect(new URL('/dashboard', req.url)) : NextResponse.next();
  }
  return tieneSesion ? NextResponse.next() : NextResponse.redirect(new URL('/login', req.url));
}

export const config = { matcher: ['/((?!api|_next|favicon.ico|.*\\..*).*)'] };
