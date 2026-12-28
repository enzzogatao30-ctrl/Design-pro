import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
export async function db() {
  const jar = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookieOptions: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' },
    cookies: { getAll: () => jar.getAll(), setAll: (l) => { try { l.forEach((c) => jar.set(c.name, c.value, c.options)); } catch {} } },
  });
}
