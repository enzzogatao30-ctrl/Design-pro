import { redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { buy, signOut, cancelOrder } from '../actions';
import { Submit, Toast } from '@/components/ui';
export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string; q?: string }> }) {
  const sb = await db();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/entrar');
  const { m, q = '' } = await searchParams;
  const [{ data: orders }, { data: cfg }, { data: access }, { data: lessons }, { data: modules }, { data: done }] = await Promise.all([
    sb.from('orders').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
    sb.from('settings').select('*').single(), sb.rpc('has_access'),
    sb.from('lessons').select('id,title,module_id').order('position'),
    sb.from('modules').select('id,title').order('position'), sb.from('progress').select('lesson_id').eq('user_id', user.id),
  ]);
  const open = orders?.find((o) => !['rejected', 'cancelled'].includes(o.status));
  const label: Record<string, string> = { awaiting_payment: 'Aguardando pagamento', under_review: 'Em análise', approved: 'Aprovado', rejected: 'Recusado', cancelled: 'Cancelado' };
  const seen = new Set(done?.map((d) => d.lesson_id));
  const all = (modules ?? []).flatMap((mod) => (lessons ?? []).filter((l) => l.module_id === mod.id));
  const next = all.find((l) => !seen.has(l.id));
  const pct = (list: { id: string }[]) => list.length ? Math.round(list.filter((l) => seen.has(l.id)).length / list.length * 100) : 0;
  return <main className="dash"><div><h1>Olá, {user.user_metadata.full_name || 'aluno'}</h1><p className="text-muted">{user.email}</p></div><Toast m={m} />
    {!open && <form action={buy}><Submit>Comprar curso</Submit></form>}
    {open?.status === 'awaiting_payment' && <div className="card"><h2>Falta o pagamento</h2>
      <p className="m">O acesso é liberado automaticamente após a confirmação. Se já pagou, atualize a página em alguns instantes e não pague de novo.</p>
      <form action={buy}><Submit>Pagar com Pix</Submit></form></div>}
    {open?.status === 'awaiting_payment' && <form action={cancelOrder}><input type="hidden" name="id" value={open.id} /><Submit className="btn-ghost" confirmText="Cancelar este pedido? Não cancele se já pagou.">Cancelar pedido</Submit></form>}
    {access && <>
      <section className="card"><h2>Progresso geral · {pct(all)}%</h2><div className="bar"><i style={{ width: `${pct(all)}%` }} /></div>
        {next && <a className="btn" href={`/aluno/aula/${next.id}`}>Continuar: {next.title}</a>}</section>
      <form role="search"><input name="q" defaultValue={q} placeholder="Pesquisar aulas" aria-label="Pesquisar aulas" /></form>
      {!all.length && <p className="card text-muted">As aulas aparecerão aqui assim que forem publicadas.</p>}
      {modules?.map((mod) => { const list = all.filter((l) => l.module_id === mod.id); const found = list.filter((l) => l.title.toLowerCase().includes(q.toLowerCase()));
        return found.length > 0 && <section key={mod.id} className="space-y-3"><h2>{mod.title} <span className="text-muted text-sm">{pct(list)}%</span></h2><div className="bar"><i style={{ width: `${pct(list)}%` }} /></div>
          <div className="grid gap-3 sm:grid-cols-2">{found.map((l) => <a key={l.id} href={`/aluno/aula/${l.id}`} className="card">{l.title}<p className="text-sm text-muted">{seen.has(l.id) ? 'Concluída' : 'Pendente'}</p></a>)}</div></section>; })}
    </>}
    <section className="card"><h2>Pagamentos</h2>{orders?.map((o) => <p key={o.id}>{o.id.slice(0, 8)} · {label[o.status]} {o.note}</p>)}</section>
    <form action={signOut}><Submit className="btn-ghost">Sair</Submit></form></main>;
}
