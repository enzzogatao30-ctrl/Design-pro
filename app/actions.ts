'use server';
import { redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { hash, ip, limit, log } from '@/lib/security';
const s = (f: FormData, k: string) => String(f.get(k) ?? '');

export async function signIn(f: FormData) {
  const email = s(f, 'email').trim().toLowerCase(), from = await ip();
  if (!(await limit(`login:${from}:${email}`, 5, 900)) || !(await limit(`login:${from}`, 30, 900))) { await log(null, 'rate_limited', 'login'); redirect('/entrar?m=Muitas+tentativas.+Aguarde'); }
  const { data, error } = await (await db()).auth.signInWithPassword({ email, password: s(f, 'password') });
  await log(data.user?.id ?? null, error ? 'login_failed' : 'login', error ? hash(email).slice(0, 12) : '');
  redirect(error ? '/entrar?m=Dados+inválidos' : '/aluno');
}
export async function signUp(f: FormData) {
  const password = s(f, 'password');
  if (password.length >= 10 && (await limit(`signup:${await ip()}`, 5, 3600))) await (await db()).auth.signUp({ email: s(f, 'email'), password,
    options: { data: { full_name: s(f, 'name') }, emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback` } });
  redirect('/entrar?m=Se+os+dados+forem+válidos,+confira+seu+e-mail');
}
export async function recover(f: FormData) {
  if (await limit(`recover:${await ip()}`, 3, 3600)) await (await db()).auth.resetPasswordForEmail(s(f, 'email'), { redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback?next=/senha` });
  redirect('/entrar?m=Se+a+conta+existir,+enviaremos+um+link');
}
export async function newPassword(f: FormData) {
  const sb = await db();
  const password = s(f, 'password');
  const { error } = password.length < 10 ? { error: true } : await sb.auth.updateUser({ password });
  if (error) redirect('/senha?erro=1');
  await sb.auth.signOut();
  redirect('/entrar?m=Senha+alterada');
}
export async function signOut() {
  const { auth } = await db();
  const { data: { user } } = await auth.getUser();
  if (user) await log(user.id, 'logout');
  await auth.signOut(); redirect('/');
}
export async function cancelOrder(f: FormData) {
  await (await db()).rpc('cancel_order', { p_order: s(f, 'id') });
  redirect('/aluno');
}
export async function buy() {
  const url = process.env.CAKTO_CHECKOUT_URL;
  const { data, error } = url ? await (await db()).rpc('create_order') : { data: null, error: true };
  if (error) redirect('/aluno?m=Vendas+indisponíveis');
  redirect(`${url}?callback=${data}`);
}
export async function toggleDone(f: FormData) {
  const sb = await db();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/entrar');
  const id = s(f, 'id');
  if (s(f, 'done')) await sb.from('progress').delete().eq('user_id', user.id).eq('lesson_id', id);
  else await sb.from('progress').insert({ user_id: user.id, lesson_id: id });
  redirect(`/aluno/aula/${encodeURIComponent(id)}`);
}
export async function like(f: FormData) {
  const sb = await db();
  const id = s(f, 'id');
  if (s(f, 'liked')) await sb.from('likes').delete().eq('submission_id', id);
  else await sb.from('likes').insert({ submission_id: id });
  redirect('/laboratorio#galeria');
}
export async function saveChallenge(f: FormData) {
  const sb = await db();
  const row = { title: s(f, 'title'), brief: s(f, 'brief'), objective: s(f, 'objective'), category: s(f, 'category'), level: s(f, 'level'), closed: s(f, 'closed') === 'on' };
  const id = s(f, 'id');
  const { error } = id ? await sb.from('challenges').update(row).eq('id', id).select('id').single() : await sb.from('challenges').insert(row);
  redirect(`/admin/laboratorio?m=${error ? 'Não+salvo' : 'Salvo'}`);
}
export async function evaluate(f: FormData) {
  const { error } = await (await db()).from('submissions').update({ status: s(f, 'status'), feedback: s(f, 'feedback') }).eq('id', s(f, 'id')).select('id').single();
  redirect(`/admin/laboratorio?m=${error ? 'Não+salvo' : 'Avaliado'}`);
}
