import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
export async function proxy(req: NextRequest) {
  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV !== 'production' ? " 'unsafe-eval'" : '';
  const csp = `default-src 'self'; script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev}; style-src 'self' 'unsafe-inline'; img-src 'self' data: ${sbUrl}; media-src 'self' ${sbUrl}; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://pay.cakto.com.br`;
  req.headers.set('x-nonce', nonce);
  req.headers.set('content-security-policy', csp);
  const jar: { name: string; value: string; options: object }[] = [];
  const sb = createServerClient(sbUrl, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookieOptions: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' },
    cookies: { getAll: () => req.cookies.getAll(), setAll: (l) => l.forEach((c) => { req.cookies.set(c.name, c.value); jar.push(c); }) },
  });
  await sb.auth.getUser();
  const res = NextResponse.next({ request: { headers: req.headers } });
  jar.forEach((c) => res.cookies.set(c.name, c.value, c.options));
  res.headers.set('content-security-policy', csp);
  return res;
}
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
