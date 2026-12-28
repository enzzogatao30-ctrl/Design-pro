import { redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const { error } = await (await db()).auth.exchangeCodeForSession(q.get('code') ?? '');
  redirect(error ? '/entrar?m=Link+inválido+ou+expirado' : q.get('next') === '/senha' ? '/senha' : '/aluno');
}
